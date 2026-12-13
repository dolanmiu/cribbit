import { afterEach, describe, expect, it, vi } from "vitest";

import type { RunnerDuty, RunnerIdentity } from "../runner/runnerDuties";
import type { RunningCrib } from "../runningCrib";
import { owner } from "../sampleCrib.test-utils";
import { db, firestore, resetFirestore } from "./fakeFirestore.test-utils";
import { createRunnerWrites } from "./runnerWrites";
import { seedCrib } from "./seedCrib.test-utils";
import { sendCritter } from "./sendCritter";
import { watchRunningCrib } from "./watchRunningCrib";

vi.mock(
  "firebase/firestore",
  async () => (await import("./fakeFirestore.test-utils")).firestore.module,
);

afterEach(resetFirestore);

describe("sending a critter somewhere", () => {
  const runner: RunnerIdentity = {
    id: "tab-1",
    uid: owner.uid,
    displayName: owner.displayName,
    kind: "browser",
    home: null,
    capacity: 8,
  };
  const cribId = "crib-1";

  /** Seeds the sample crib, holds Bramble as `runner` and watches what comes back. */
  const holdingBramble = async () => {
    const seen: RunningCrib[] = [];
    const store = createRunnerWrites(db);
    const perform = (duty: RunnerDuty) => store.perform(cribId, runner, duty);

    seedCrib(cribId);
    watchRunningCrib(
      db,
      cribId,
      (crib) => seen.push(crib),
      () => {},
    );
    await perform({ type: "claim", critterId: "bramble" });

    return { perform, bramble: () => seen.at(-1)?.critters.find(({ id }) => id === "bramble") };
  };

  it("waits for the critter's runner, which sets it off with its needs as they stand", async () => {
    const { perform, bramble } = await holdingBramble();

    await sendCritter(db, cribId, "bramble", "tv-1", "fun", owner.uid);

    const waiting = { furnitureId: "tv-1", errand: "fun", startedAt: null, minutes: null };

    expect(bramble()?.order).toEqual(waiting);
    expect(firestore.docs.get(`cribs/${cribId}/orders/bramble`)).toMatchObject({
      givenBy: owner.uid,
    });

    const needs = { ...bramble()!.needs, tending: null, minute: 2000 };

    await perform({
      type: "setOff",
      critterId: "bramble",
      order: { furnitureId: "tv-1", errand: "fun", startedAt: 2000, minutes: 40 },
      needs,
    });

    expect(bramble()?.order).toEqual({ ...waiting, startedAt: 2000, minutes: 40 });
    expect(bramble()?.needs).toEqual(needs);
  });

  it("leaves an order given in the meantime waiting its turn, and lets one go for no time", async () => {
    const { perform, bramble } = await holdingBramble();

    await sendCritter(db, cribId, "bramble", "pool-1", "fun", owner.uid);
    await expect(
      perform({
        type: "setOff",
        critterId: "bramble",
        order: { furnitureId: "tv-1", errand: "fun", startedAt: 2000, minutes: 40 },
        needs: bramble()!.needs,
      }),
    ).rejects.toThrow("Someone has since sent bramble to do something else.");
    expect(bramble()?.order?.startedAt).toBeNull();

    await perform({
      type: "dropOrder",
      critterId: "bramble",
      order: { furnitureId: "pool-1", errand: "fun", startedAt: 2000, minutes: 0 },
    });

    expect(bramble()?.order).toMatchObject({ startedAt: 2000, minutes: 0 });
  });
});
