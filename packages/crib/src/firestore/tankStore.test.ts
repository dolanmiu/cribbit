import { afterEach, describe, expect, it, vi } from "vitest";

import { db, firestore, resetFirestore } from "./fakeFirestore.test-utils";
import { createTankStore } from "./tankStore";

vi.mock(
  "firebase/firestore",
  async () => (await import("./fakeFirestore.test-utils")).firestore.module,
);

afterEach(resetFirestore);

const path = "cribs/crib-1/tanks/tank-1";

describe("createTankStore", () => {
  it("sets up a tank that has no upkeep yet, fresh as of the minute", async () => {
    await createTankStore(db).keep("crib-1", "uid-1", "tank-1", "tend", 300, null);

    expect(firestore.docs.get(path)).toMatchObject({
      tendedAt: 300,
      cleanedAt: 300,
      keptBy: "uid-1",
    });
  });

  it("writes over only the minute of the care done, as whoever did it", async () => {
    const store = createTankStore(db);

    firestore.docs.set(path, { tendedAt: 100, cleanedAt: 100, keptBy: "uid-1" });
    await store.keep("crib-1", "uid-2", "tank-1", "clean", 500, {
      furnitureId: "tank-1",
      tendedAt: 100,
      cleanedAt: 100,
    });

    expect(firestore.docs.get(path)).toMatchObject({
      tendedAt: 100,
      cleanedAt: 500,
      keptBy: "uid-2",
    });
  });

  it("follows every tank's upkeep by the piece it keeps", async () => {
    const store = createTankStore(db);
    const seen: unknown[] = [];
    const stop = store.watch(
      "crib-1",
      (tanks) => seen.push(tanks),
      () => {},
    );

    await store.keep("crib-1", "uid-1", "tank-1", "tend", 300, null);
    stop();

    expect(seen.at(-1)).toEqual([{ furnitureId: "tank-1", tendedAt: 300, cleanedAt: 300 }]);
  });
});
