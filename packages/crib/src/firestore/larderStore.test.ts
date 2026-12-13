import { afterEach, describe, expect, it, vi } from "vitest";

import { acornSettings } from "@cribbit/models";

import { db, firestore, resetFirestore } from "./fakeFirestore.test-utils";
import { createLarderStore } from "./larderStore";
import { startingPurse } from "./purse";

vi.mock(
  "firebase/firestore",
  async () => (await import("./fakeFirestore.test-utils")).firestore.module,
);

afterEach(resetFirestore);

describe("createLarderStore", () => {
  it("delivers an order a grocery at a time, each paid for as it comes", async () => {
    const store = createLarderStore(db);
    const seen: unknown[] = [];
    const stop = store.watch(
      "crib-1",
      (larder) => seen.push(larder),
      () => {},
    );

    const delivery = await store.order("crib-1", "uid-1", { eggs: 2, milk: 1 }, startingPurse, {});

    stop();

    expect(delivery).toEqual({ delivered: { milk: 1, eggs: 2 }, refused: null });
    expect(seen.at(-1)).toEqual({ milk: 1, eggs: 2 });
    // Eggs are 2 acorns each and milk 1.
    expect(firestore.docs.get("cribs/crib-1/purses/main")).toMatchObject({
      acorns: acornSettings.starting - 5,
      change: { kind: "groceries", id: "eggs" },
    });
    expect(firestore.docs.get("cribs/crib-1/larder/eggs")).toMatchObject({
      count: 2,
      change: { kind: "delivered", id: "uid-1" },
      changedBy: "uid-1",
    });
  });

  it("adds to what the larder has", async () => {
    const store = createLarderStore(db);

    await store.order("crib-1", "uid-1", { bread: 2 }, startingPurse, {});
    await store.order(
      "crib-1",
      "uid-1",
      { bread: 3 },
      { acorns: acornSettings.starting - 2, stored: true },
      { bread: 2 },
    );

    expect(firestore.docs.get("cribs/crib-1/larder/bread")).toMatchObject({ count: 5 });
    expect(firestore.docs.get("cribs/crib-1/purses/main")).toMatchObject({
      acorns: acornSettings.starting - 5,
    });
  });

  it("stops at the first grocery the rules refuse, keeping what came before", async () => {
    const store = createLarderStore(db);
    let writes = 0;

    firestore.commits.before = () => {
      writes += 1;

      if (writes === 2) {
        throw new Error("Not enough acorns");
      }
    };

    const delivery = await store.order(
      "crib-1",
      "uid-1",
      { apple: 1, milk: 1, cheese: 1 },
      startingPurse,
      {},
    );

    expect(delivery).toEqual({ delivered: { apple: 1 }, refused: "milk" });
    expect(firestore.docs.has("cribs/crib-1/larder/cheese")).toBe(false);
  });

  it("leaves out anything that isn't a grocery", () => {
    const store = createLarderStore(db);
    const seen: unknown[] = [];

    firestore.docs.set("cribs/crib-1/larder/caviar", { count: 3 });
    firestore.docs.set("cribs/crib-1/larder/milk", { count: 2 });
    store.watch(
      "crib-1",
      (larder) => seen.push(larder),
      () => {},
    )();

    expect(seen).toEqual([{ milk: 2 }]);
  });
});
