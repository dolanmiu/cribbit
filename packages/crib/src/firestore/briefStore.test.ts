import { afterEach, describe, expect, it, vi } from "vitest";

import { asItComes, type StoredBrief } from "../briefs/briefs";
import { createBriefStore } from "./briefStore";
import { db, firestore, resetFirestore } from "./fakeFirestore.test-utils";

vi.mock(
  "firebase/firestore",
  async () => (await import("./fakeFirestore.test-utils")).firestore.module,
);

afterEach(resetFirestore);

describe("createBriefStore", () => {
  it("says who a critter is as whoever wrote it, follows it, and takes it back", async () => {
    const store = createBriefStore(db);
    const seen: (readonly StoredBrief[])[] = [];
    const stop = store.watch("crib-1", (briefs) => seen.push(briefs), vi.fn());
    const brief = { prompt: "Look after the calendar.", workstation: "writing-desk" } as const;
    const stored = { ...brief, critterId: "pip", writtenBy: "uid-1" };

    expect(await store.read("crib-1", "pip")).toBeNull();

    await store.write("crib-1", "uid-1", "pip", brief);

    expect(firestore.docs.get("cribs/crib-1/briefs/pip")).toMatchObject({
      ...brief,
      writtenBy: "uid-1",
    });
    expect(await store.read("crib-1", "pip")).toEqual(stored);
    expect(seen.at(-1)).toEqual([stored]);

    await store.write("crib-1", "uid-2", "pip", asItComes);

    expect(seen.at(-1)).toEqual([{ ...asItComes, critterId: "pip", writtenBy: "uid-2" }]);
    stop();
  });
});
