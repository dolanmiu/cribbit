import { afterEach, describe, expect, it, vi } from "vitest";

import type { StoredFreeWill } from "../freeWill/freeWill";
import { db, resetFirestore } from "./fakeFirestore.test-utils";
import { createFreeWillStore } from "./freeWillStore";

vi.mock(
  "firebase/firestore",
  async () => (await import("./fakeFirestore.test-utils")).firestore.module,
);

afterEach(resetFirestore);

const call = { kind: "call", nowMs: 10, untilMs: 100 } as const;

describe("createFreeWillStore", () => {
  it("counts a critter's calls against the limit its person set, and keeps what it chose", async () => {
    const store = createFreeWillStore(db);
    const seen: (readonly StoredFreeWill[])[] = [];
    const stop = store.watch("crib-1", (freeWills) => seen.push(freeWills), vi.fn());
    const whim = { did: "Having tea", thought: "Lovely.", atMs: 20 };

    await store.change("crib-1", "ada", "pip", { kind: "limit", dailyLimit: 1 });
    expect(await store.change("crib-1", "ada", "pip", call)).toBe(true);
    expect(await store.change("crib-1", "ada", "pip", call)).toBe(false);
    await store.change("crib-1", "ada", "pip", { kind: "chose", whim });

    expect(seen.at(-1)).toEqual([
      {
        critterId: "pip",
        dailyLimit: 1,
        calls: 1,
        callsUntilMs: 100,
        lately: [whim],
        writtenBy: "ada",
      },
    ]);
    stop();
  });

  it("starts afresh from one somebody else wrote", async () => {
    const store = createFreeWillStore(db);
    const seen: (readonly StoredFreeWill[])[] = [];

    await store.change("crib-1", "ada", "pip", { kind: "limit", dailyLimit: 0 });
    expect(await store.change("crib-1", "sam", "pip", call)).toBe(true);
    store.watch("crib-1", (freeWills) => seen.push(freeWills), vi.fn())();
    expect(seen.at(-1)).toMatchObject([{ calls: 1, writtenBy: "sam" }]);
    expect(seen.at(-1)?.[0].dailyLimit).toBeGreaterThan(0);
  });
});
