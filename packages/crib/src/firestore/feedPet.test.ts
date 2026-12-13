import { afterEach, describe, expect, it, vi } from "vitest";

import type { RunnerIdentity } from "../runner/runnerDuties";
import type { RunningCrib } from "../runningCrib";
import { owner } from "../sampleCrib.test-utils";
import { db, firestore, resetFirestore } from "./fakeFirestore.test-utils";
import { createRunnerWrites } from "./runnerWrites";
import { seedCrib } from "./seedCrib.test-utils";
import { watchRunningCrib } from "./watchRunningCrib";

vi.mock(
  "firebase/firestore",
  async () => (await import("./fakeFirestore.test-utils")).firestore.module,
);

afterEach(resetFirestore);

const runner: RunnerIdentity = {
  id: "tab-1",
  uid: owner.uid,
  displayName: owner.displayName,
  kind: "browser",
  home: null,
  capacity: 8,
};
const petPath = "cribs/crib-1/pets/mochi";
const suppliesPath = "cribs/crib-1/petSupplies/main";

/** The sample crib with Mochi at home, fed at minute 100, and two tins of tuna in. */
const withMochi = () => {
  seedCrib("crib-1");
  firestore.docs.set(petPath, {
    name: "Mochi",
    species: "cat",
    coat: "ginger",
    adoptedAt: 100,
    fedAt: 100,
    ate: null,
  });
  firestore.docs.set(suppliesPath, { stock: { "tuna-tin": 2, eelgrass: 1 } });
};

describe("a runner feeding a pet", () => {
  it("hears the crib's pets and what it has in for them", () => {
    withMochi();
    const seen: RunningCrib[] = [];

    watchRunningCrib(
      db,
      "crib-1",
      (crib) => seen.push(crib),
      () => {},
    );

    expect(seen.at(-1)?.pets).toEqual([
      {
        id: "mochi",
        name: "Mochi",
        species: "cat",
        coat: "ginger",
        adoptedAt: 100,
        fedAt: 100,
        ate: null,
      },
    ]);
    expect(seen.at(-1)?.petStock).toEqual({ "tuna-tin": 2, eelgrass: 1 });
  });

  it("gives it a meal from the crib's supplies in one write, once", async () => {
    withMochi();
    const writes = createRunnerWrites(db);
    const meal = {
      type: "feedPet",
      petId: "mochi",
      food: "tuna-tin",
      minute: 900,
      fedAt: 100,
    } as const;

    await writes.perform("crib-1", runner, meal);
    // A second runner that saw it hungry before the first fed it leaves it be.
    await writes.perform("crib-1", runner, meal);

    expect(firestore.docs.get(petPath)).toMatchObject({
      fedAt: 900,
      ate: "tuna-tin",
      changedBy: owner.uid,
    });
    expect(firestore.docs.get(suppliesPath)).toMatchObject({
      stock: { "tuna-tin": 1, eelgrass: 1 },
      change: { kind: "eaten", id: "mochi" },
    });
  });
});
