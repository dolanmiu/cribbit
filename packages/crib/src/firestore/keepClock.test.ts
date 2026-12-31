import { afterEach, describe, expect, it, vi } from "vitest";

import { runnerSettings } from "@punktown/models";

import { firestore, resetFirestore } from "./fakeFirestore.test-utils";
import { openAndRun } from "./runnerWrites.test-utils";
import { storedAt } from "./seedCrib.test-utils";

vi.mock(
  "firebase/firestore",
  async () => (await import("./fakeFirestore.test-utils")).firestore.module,
);

afterEach(resetFirestore);

describe("keeping the town's clock", () => {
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

  it("reads a town from before hosting as local, and brings it up to date when keeping its clock", async () => {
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
