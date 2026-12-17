import { afterEach, describe, expect, it, vi } from "vitest";

import { runnerSettings } from "@cribbit/models";

import type { RunnerDuty, RunnerIdentity } from "../runner/runnerDuties";
import type { RunningCrib } from "../runningCrib";
import { owner } from "../sampleCrib.test-utils";
import { db, firestore, resetFirestore } from "./fakeFirestore.test-utils";
import { createRunnerWrites } from "./runnerWrites";
import { seedCrib, storedAt, withoutHome } from "./seedCrib.test-utils";
import { watchRunningCrib } from "./watchRunningCrib";

vi.mock(
  "firebase/firestore",
  async () => (await import("./fakeFirestore.test-utils")).firestore.module,
);

afterEach(resetFirestore);

describe("running a crib", () => {
  const runner: RunnerIdentity = {
    id: "tab-1",
    uid: owner.uid,
    displayName: owner.displayName,
    kind: "browser",
    home: null,
    capacity: 8,
  };

  /** Seeds the sample crib and runs it as `runner`, watching what comes back. */
  const openAndRun = async () => {
    const cribId = "crib-1";
    const store = createRunnerWrites(db);
    const seen: RunningCrib[] = [];

    seedCrib(cribId);
    watchRunningCrib(
      db,
      cribId,
      (crib) => seen.push(crib),
      () => {},
    );

    const perform = (duty: RunnerDuty) => store.perform(cribId, runner, duty);

    return { store, cribId, perform, latest: () => seen.at(-1) };
  };

  it("joins the crib, beats, and says which critters it runs", async () => {
    const { latest, perform, store, cribId } = await openAndRun();

    await perform({ type: "join" });
    await perform({ type: "claim", critterId: "pip" });
    firestore.docs.set(`cribs/${cribId}/runners/tab-1`, {
      ...firestore.docs.get(`cribs/${cribId}/runners/tab-1`),
      heartbeatAt: storedAt(1_000),
    });
    await perform({ type: "heartbeat" });

    expect(latest()?.runners).toEqual([
      {
        id: "tab-1",
        uid: owner.uid,
        displayName: owner.displayName,
        kind: "browser",
        home: null,
        capacity: 8,
        startedAtMs: firestore.stampedAt,
        heartbeatAtMs: firestore.stampedAt,
      },
    ]);
    expect(latest()?.critters.map(({ id, runner }) => [id, runner])).toEqual([
      ["bramble", null],
      ["clover", null],
      ["pip", "tab-1"],
    ]);

    await store.stopRunner(cribId, "tab-1");

    expect(latest()?.runners).toEqual([]);
  });

  it("hands back and records only the critters it still holds", async () => {
    const { latest, perform, cribId } = await openAndRun();
    const needs = { ...latest()!.critters[2].needs, tending: "fun" as const, minute: 2000 };

    await perform({ type: "claim", critterId: "pip" });
    await perform({ type: "checkpoint", critterId: "pip", needs });

    expect(latest()?.critters[2].needs).toEqual(needs);

    firestore.docs.set(`cribs/${cribId}/leases/pip`, { runner: "tab-2", uid: "u2" });

    await expect(perform({ type: "release", critterId: "pip" })).rejects.toThrow(
      "Another runner now runs pip.",
    );
    await expect(perform({ type: "checkpoint", critterId: "clover", needs })).rejects.toThrow(
      "Another runner now runs clover.",
    );
    expect(firestore.docs.get(`cribs/${cribId}/leases/pip`)).toMatchObject({ runner: "tab-2" });

    firestore.docs.set(`cribs/${cribId}/leases/pip`, { runner: "tab-1", uid: owner.uid });
    await perform({ type: "release", critterId: "pip" });

    expect(latest()?.critters[2].runner).toBeNull();
  });

  it("starts a held critter on a meal, taking one of each grocery that goes in it", async () => {
    const { latest, perform, cribId } = await openAndRun();
    const needs = { ...latest()!.critters[0].needs, tending: "hunger" as const, minute: 2000 };
    const meal = { dish: "omelette" as const, with: ["eggs", "cheese"] as const, startedAt: 2000 };

    firestore.docs.set(`cribs/${cribId}/larder/eggs`, { count: 2 });
    firestore.docs.set(`cribs/${cribId}/larder/cheese`, { count: 1 });
    await perform({ type: "claim", critterId: "bramble" });
    await perform({
      type: "cook",
      critterId: "bramble",
      meal: { ...meal, with: [...meal.with] },
      needs,
      order: null,
    });

    const bramble = latest()?.critters.find(({ id }) => id === "bramble");

    expect(bramble?.meal).toEqual(meal);
    expect(bramble?.needs).toEqual(needs);
    expect(latest()?.larder).toEqual({ eggs: 1, cheese: 0 });
    expect(firestore.docs.get(`cribs/${cribId}/larder/eggs`)).toMatchObject({
      change: { kind: "taken", id: "bramble" },
      changedBy: owner.uid,
    });

    // The cheese has gone, so the next omelette can't be made.
    await expect(
      perform({
        type: "cook",
        critterId: "bramble",
        meal: { ...meal, with: [...meal.with], startedAt: 2100 },
        needs,
        order: null,
      }),
    ).rejects.toThrow("The larder no longer has what bramble meant to cook with.");
    expect(latest()?.critters.find(({ id }) => id === "bramble")?.meal?.startedAt).toBe(2000);
  });

  it("gives a critter stored before homes none when it records its needs, and keeps any it has", async () => {
    const { latest, perform, cribId } = await openAndRun();
    const needs = { ...latest()!.critters[2].needs, minute: 2000 };
    firestore.docs.set(
      `cribs/${cribId}/critters/pip`,
      withoutHome(firestore.docs.get(`cribs/${cribId}/critters/pip`)!),
    );
    firestore.docs.set(`cribs/${cribId}/critters/clover`, {
      ...firestore.docs.get(`cribs/${cribId}/critters/clover`),
      home: "checkout",
    });
    await perform({ type: "claim", critterId: "pip" });
    await perform({ type: "claim", critterId: "clover" });

    expect(latest()?.critters[2].home).toBeNull();

    await perform({ type: "checkpoint", critterId: "pip", needs });
    await perform({ type: "checkpoint", critterId: "clover", needs });

    expect(firestore.docs.get(`cribs/${cribId}/critters/pip`)).toMatchObject({ home: null });
    expect(firestore.docs.get(`cribs/${cribId}/critters/clover`)).toMatchObject({
      home: "checkout",
    });
  });

  it("changes what a held critter is doing, with its needs as they stood, and nobody else's", async () => {
    const { latest, perform, store, cribId } = await openAndRun();
    const needs = { ...latest()!.critters[2].needs, minute: 2100 };

    await perform({ type: "claim", critterId: "pip" });
    await store.setStatus(cribId, runner, { critterId: "pip", status: "blocked", needs });

    expect(firestore.docs.get(`cribs/${cribId}/critters/pip`)).toMatchObject({
      status: "blocked",
      needs,
      home: null,
    });
    await expect(
      store.setStatus(cribId, runner, { critterId: "clover", status: "working", needs }),
    ).rejects.toThrow("Another runner now runs clover.");
  });

  it("says what a held critter's agent is doing, and where, and forgets it when its status changes", async () => {
    const { latest, perform, store, cribId } = await openAndRun();
    const needs = { ...latest()!.critters[2].needs, minute: 2100 };

    await perform({ type: "claim", critterId: "pip" });
    await store.setActivity(cribId, runner, "pip", "reading", "kanban-1");

    expect(latest()?.critters.find(({ id }) => id === "pip")).toMatchObject({
      activity: "reading",
      workingAt: "kanban-1",
    });

    await store.setStatus(cribId, runner, { critterId: "pip", status: "complete", needs });

    expect(firestore.docs.get(`cribs/${cribId}/critters/pip`)).toMatchObject({
      activity: null,
      workingAt: null,
    });
    await expect(store.setActivity(cribId, runner, "clover", "running", null)).rejects.toThrow(
      "Another runner now runs clover.",
    );
  });

  it("asks what a held critter's agent is waiting on, and forgets it when its status changes", async () => {
    const { latest, perform, store, cribId } = await openAndRun();
    const needs = { ...latest()!.critters[2].needs, minute: 2100 };
    const question = {
      id: "q1",
      action: "Run npm test",
      detail: null,
      canOnce: true,
      canAlways: true,
      answer: null,
    };

    await perform({ type: "claim", critterId: "pip" });
    await store.setStatus(cribId, runner, { critterId: "pip", status: "blocked", needs });
    await store.setQuestion(cribId, runner, "pip", question);

    expect(latest()?.critters.find(({ id }) => id === "pip")?.question).toEqual(question);

    await store.setStatus(cribId, runner, { critterId: "pip", status: "working", needs });

    expect(latest()?.critters.find(({ id }) => id === "pip")?.question).toBeNull();
    await expect(store.setQuestion(cribId, runner, "clover", question)).rejects.toThrow(
      "Another runner now runs clover.",
    );
  });

  it("asks for a held sample critter, and lets it stop waiting once answered", async () => {
    const { latest, perform } = await openAndRun();
    const needs = { ...latest()!.critters[2].needs, minute: 2100 };
    const question = {
      id: "sample-pip",
      action: "Hand it in",
      detail: null,
      canOnce: true,
      canAlways: false,
      answer: null,
    };
    const pip = () => latest()?.critters.find(({ id }) => id === "pip");

    await perform({ type: "claim", critterId: "pip" });
    await perform({ type: "ask", critterId: "pip", question });

    expect(pip()?.question).toEqual(question);

    await perform({ type: "settle", change: { critterId: "pip", status: "complete", needs } });

    expect(pip()).toMatchObject({ status: "complete", question: null, needs });
    await expect(perform({ type: "ask", critterId: "clover", question })).rejects.toThrow(
      "Another runner now runs clover.",
    );
  });

  it("reads a critter stored before activities as doing nothing, and gives it one with its next change", async () => {
    const { latest, perform, cribId } = await openAndRun();
    const stored = firestore.docs.get(`cribs/${cribId}/critters/pip`)!;
    firestore.docs.set(
      `cribs/${cribId}/critters/pip`,
      Object.fromEntries(
        Object.entries(stored).filter(
          ([key]) => key !== "activity" && key !== "question" && key !== "workingAt",
        ),
      ),
    );
    await perform({ type: "claim", critterId: "pip" });

    expect(latest()?.critters.find(({ id }) => id === "pip")?.activity).toBeNull();
    expect(latest()?.critters.find(({ id }) => id === "pip")?.question).toBeNull();
    expect(latest()?.critters.find(({ id }) => id === "pip")?.workingAt).toBeNull();

    await perform({
      type: "checkpoint",
      critterId: "pip",
      needs: { ...latest()!.critters[2].needs, minute: 2000 },
    });

    expect(firestore.docs.get(`cribs/${cribId}/critters/pip`)).toMatchObject({
      activity: null,
      question: null,
      workingAt: null,
    });
  });

  it("clears away a runner long gone", async () => {
    const { latest, perform, cribId } = await openAndRun();

    firestore.docs.set(`cribs/${cribId}/runners/old`, {
      ...firestore.docs.get(`cribs/${cribId}/critters/pip`),
      startedAt: storedAt(0),
      heartbeatAt: storedAt(0),
    });
    await perform({ type: "forget", runnerId: "old" });

    expect(latest()?.runners).toEqual([]);
  });

  it("moves the clock's stamp on while it runs, and starts it again where it stopped", async () => {
    const { latest, perform, cribId } = await openAndRun();
    const crib = `cribs/${cribId}`;
    const lapse = runnerSettings.clockLapseSeconds * 1000;
    const keptAt = Date.now() - 1_000;
    const clock = (setAtMs: number, keptAtMs: number) => ({
      minute: 600,
      speed: "play",
      setAt: { toMillis: () => setAtMs },
      keptAt: { toMillis: () => keptAtMs },
    });

    firestore.docs.set(crib, {
      ...firestore.docs.get(crib),
      clock: clock(keptAt - 60_000, keptAt),
    });
    await perform({ type: "keepClock" });

    expect(latest()?.clock).toEqual({
      minute: 600,
      speed: "play",
      setAtMs: keptAt - 60_000,
      keptAtMs: firestore.stampedAt,
    });

    const stoppedLongAgo = Date.now() - 86_400_000;

    firestore.docs.set(crib, {
      ...firestore.docs.get(crib),
      clock: clock(stoppedLongAgo - 60_000, stoppedLongAgo),
    });
    await perform({ type: "keepClock" });

    expect(latest()?.clock).toEqual({
      minute: 600 + (60_000 + lapse) / 1000,
      speed: "play",
      setAtMs: firestore.stampedAt,
      keptAtMs: firestore.stampedAt,
    });
  });

  it("reads a crib from before hosting as local, and brings it up to date when keeping its clock", async () => {
    const { latest, perform, cribId } = await openAndRun();
    const crib = `cribs/${cribId}`;
    const legacy = { ...firestore.docs.get(crib) };
    delete legacy.hosting;
    delete legacy.timeZone;
    const setAt = storedAt(Date.now() - 10_000);

    firestore.docs.set(crib, { ...legacy, clock: { minute: 600, speed: "play", setAt } });
    await perform({ type: "join" });

    expect(latest()).toMatchObject({
      hosting: "local",
      timeZone: null,
      clock: { keptAtMs: setAt.toMillis() },
    });

    await perform({ type: "keepClock" });

    expect(firestore.docs.get(crib)).toMatchObject({
      hosting: "local",
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      clock: { keptAt: { toMillis: expect.any(Function) } },
    });
  });

  it("plays a clock left on fast forward, starting it again from where it reads", async () => {
    const { latest, perform, cribId } = await openAndRun();
    const crib = `cribs/${cribId}`;
    const setAt = storedAt(Date.now() - 10_000);

    firestore.docs.set(crib, {
      ...firestore.docs.get(crib),
      clock: { minute: 600, speed: "fast", setAt, keptAt: storedAt(Date.now()) },
    });
    await perform({ type: "join" });

    expect(latest()?.clock).toMatchObject({ speed: "play", minute: 600 });

    await perform({ type: "keepClock" });

    expect(firestore.docs.get(crib)).toMatchObject({
      clock: { minute: 610, speed: "play", setAt: { toMillis: expect.any(Function) } },
    });
  });
});
