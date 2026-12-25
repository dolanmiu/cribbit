import { afterEach, describe, expect, it, vi } from "vitest";

import type { RunningCrib } from "../runningCrib";
import { owner, sampleMinute } from "../sampleCrib.test-utils";
import { db, firestore, resetFirestore } from "./fakeFirestore.test-utils";
import { seedCrib } from "./seedCrib.test-utils";
import { watchRunningCrib } from "./watchRunningCrib";

vi.mock(
  "firebase/firestore",
  async () => (await import("./fakeFirestore.test-utils")).firestore.module,
);

afterEach(resetFirestore);

const watch = (cribId: string) => {
  const seen: RunningCrib[] = [];
  const errors: unknown[] = [];
  const stop = watchRunningCrib(
    db,
    cribId,
    (crib) => seen.push(crib),
    (error) => errors.push(error),
  );

  return { seen, errors, stop };
};

describe("watchRunningCrib", () => {
  it("reports the whole crib once every part has arrived, then on every change", async () => {
    seedCrib();
    const { seen, stop } = watch("crib-1");

    expect(seen).toHaveLength(1);
    expect(seen[0]).toMatchObject({
      cribId: "crib-1",
      ownerUid: owner.uid,
      hosting: "local",
      clock: {
        minute: sampleMinute,
        speed: "play",
        setAtMs: firestore.stampedAt,
        keptAtMs: firestore.stampedAt,
      },
      runners: [],
      tasks: [
        { id: "tidy", critterId: "pip", title: "Tidy the README", state: "active", order: 0 },
      ],
    });
    expect(seen[0].critters.map(({ name, runner }) => [name, runner])).toEqual([
      ["Bramble", null],
      ["Clover", null],
      ["Pip", null],
    ]);

    await firestore.module.setDoc({ path: "cribs/crib-1/leases/pip" }, { runner: "tab-1" });
    stop();
    await firestore.module.deleteDoc({ path: "cribs/crib-1/leases/pip" });

    expect(seen.at(-1)?.critters.find(({ id }) => id === "pip")?.runner).toBe("tab-1");
  });

  it("brings each critter's meal, the furniture and what's in the larder", async () => {
    seedCrib();
    firestore.docs.set("cribs/crib-1/furniture/stove-1", {
      kind: "stove",
      at: { x: 0, z: 5 },
      rotation: 0,
      placedBy: owner.uid,
    });
    firestore.docs.set("cribs/crib-1/larder/eggs", { count: 2 });
    firestore.docs.set("cribs/crib-1/larder/caviar", { count: 3 });
    const { seen, stop } = watch("crib-1");

    await firestore.module.setDoc(
      { path: "cribs/crib-1/meals/pip" },
      { dish: "omelette", with: ["eggs"], startedAt: 600, cookedBy: owner.uid },
    );
    stop();

    const crib = seen.at(-1);

    expect(crib?.furniture).toEqual([
      { id: "stove-1", kind: "stove", at: { x: 0, z: 5 }, rotation: 0 },
    ]);
    // A grocery this build doesn't sell is left out rather than kept as something it isn't.
    expect(crib?.larder).toEqual({ eggs: 2 });
    expect(crib?.critters.find(({ id }) => id === "pip")?.meal).toEqual({
      dish: "omelette",
      with: ["eggs"],
      startedAt: 600,
    });
    expect(crib?.critters.find(({ id }) => id === "clover")?.meal).toBeNull();
  });

  // An agent's tool waits while its critter walks to the piece, so a runner has to know its floor.
  it("says which floor each piece stands on", () => {
    seedCrib();
    const at = { x: 0, z: 5 };

    firestore.docs.set("cribs/crib-1/furniture/chair-1", {
      kind: "armchair",
      at,
      rotation: 0,
      storey: 0,
      placedBy: owner.uid,
    });
    firestore.docs.set("cribs/crib-1/furniture/shelf-1", {
      kind: "bookshelf",
      at,
      rotation: 1,
      storey: 2,
      placedBy: owner.uid,
    });
    const { seen, stop } = watch("crib-1");

    stop();

    expect(seen.at(-1)?.furniture).toEqual([
      { id: "chair-1", kind: "armchair", at, rotation: 0 },
      { id: "shelf-1", kind: "bookshelf", at, rotation: 1, storey: 2 },
    ]);
  });

  it("says when the crib it is watching is gone, and reports nothing", () => {
    const { seen, errors } = watch("missing");

    expect(seen).toEqual([]);
    expect(errors).toEqual([new Error("This crib no longer exists.")]);
  });
});
