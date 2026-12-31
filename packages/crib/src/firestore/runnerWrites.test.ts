import { afterEach, describe, expect, it, vi } from "vitest";

import type { AgentErrand } from "@punktown/models";

import { owner } from "../sampleCrib.test-utils";
import { firestore, resetFirestore } from "./fakeFirestore.test-utils";
import { openAndRun, runner } from "./runnerWrites.test-utils";
import { storedAt, withoutHome } from "./seedCrib.test-utils";

vi.mock(
  "firebase/firestore",
  async () => (await import("./fakeFirestore.test-utils")).firestore.module,
);

afterEach(resetFirestore);

const errand: AgentErrand = {
  tool: "Read the board",
  yard: null,
  spot: { x: 1, z: 2 },
  facing: 0,
  seconds: 3,
  over: false,
  problem: null,
};

describe("running a town", () => {
  it("joins the town, beats, and says which critters it runs", async () => {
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

  it("says what a held critter's agent is doing, and the tool it's off to use, until its status changes", async () => {
    const { latest, perform, store, cribId } = await openAndRun();
    const needs = { ...latest()!.critters[2].needs, minute: 2100 };

    await perform({ type: "claim", critterId: "pip" });
    await store.setActivity(cribId, runner, "pip", "reading");
    await store.setErrand(cribId, runner, "pip", errand, "kanban-1");

    expect(latest()?.critters.find(({ id }) => id === "pip")).toMatchObject({
      activity: "reading",
      workingAt: "kanban-1",
      errand,
    });

    await store.setStatus(cribId, runner, { critterId: "pip", status: "complete", needs });

    expect(firestore.docs.get(`cribs/${cribId}/critters/pip`)).toMatchObject({
      activity: null,
      workingAt: null,
      errand: null,
    });
    await expect(store.setActivity(cribId, runner, "clover", "running")).rejects.toThrow(
      "Another runner now runs clover.",
    );
    await expect(store.setErrand(cribId, runner, "clover", errand, "kanban-1")).rejects.toThrow(
      "Another runner now runs clover.",
    );
  });

  it("says a held critter's agent has gone quiet, and forgets it when it speaks or its status changes", async () => {
    const { latest, perform, store, cribId } = await openAndRun();
    const needs = { ...latest()!.critters[2].needs, minute: 2100 };
    const pip = () => latest()?.critters.find(({ id }) => id === "pip");

    await perform({ type: "claim", critterId: "pip" });
    await store.setQuiet(cribId, runner, "pip", 42_000);

    expect(pip()?.quietSinceMs).toBe(42_000);

    await store.setQuiet(cribId, runner, "pip", null);

    expect(pip()?.quietSinceMs).toBeNull();

    await store.setQuiet(cribId, runner, "pip", 42_000);
    await store.setStatus(cribId, runner, { critterId: "pip", status: "complete", needs });

    expect(pip()?.quietSinceMs).toBeNull();
    await expect(store.setQuiet(cribId, runner, "clover", 42_000)).rejects.toThrow(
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
          ([key]) => !["activity", "question", "workingAt", "quietSince"].includes(key),
        ),
      ),
    );
    await perform({ type: "claim", critterId: "pip" });

    expect(latest()?.critters.find(({ id }) => id === "pip")?.activity).toBeNull();
    expect(latest()?.critters.find(({ id }) => id === "pip")?.question).toBeNull();
    expect(latest()?.critters.find(({ id }) => id === "pip")?.workingAt).toBeNull();
    expect(latest()?.critters.find(({ id }) => id === "pip")?.quietSinceMs).toBeNull();

    await perform({
      type: "checkpoint",
      critterId: "pip",
      needs: { ...latest()!.critters[2].needs, minute: 2000 },
    });

    expect(firestore.docs.get(`cribs/${cribId}/critters/pip`)).toMatchObject({
      activity: null,
      question: null,
      workingAt: null,
      quietSince: null,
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
});
