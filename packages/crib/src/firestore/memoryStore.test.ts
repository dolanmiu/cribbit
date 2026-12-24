import { afterEach, describe, expect, it, vi } from "vitest";

import type { StoredMemory } from "../memories/memories";
import { db, firestore, resetFirestore } from "./fakeFirestore.test-utils";
import { createMemoryStore } from "./memoryStore";

vi.mock(
  "firebase/firestore",
  async () => (await import("./fakeFirestore.test-utils")).firestore.module,
);

afterEach(resetFirestore);

const ownPath = "cribs/crib-1/memories/pip";
const filedPath = "cribs/crib-1/sheets/memory-pip";

/** Pip's memory as it was kept before it had its own, filed by `writtenBy`. */
const file = (writtenBy = "uid-1") =>
  firestore.docs.set(filedPath, {
    furnitureId: "cabinet",
    title: "Pip's memory",
    text: "The tests run with npm test.",
    keptIn: null,
    critterId: "pip",
    writtenBy,
  });

describe("createMemoryStore", () => {
  it("has a critter remember what it's told, follows it, and has it forget", async () => {
    const store = createMemoryStore(db);
    const seen: (readonly StoredMemory[])[] = [];
    const stop = store.watch("crib-1", (memories) => seen.push(memories), vi.fn());

    expect(await store.read("crib-1", "pip")).toBeNull();

    await store.write("crib-1", "uid-1", "pip", "Tag, then push.");

    const kept = { critterId: "pip", text: "Tag, then push.", writtenBy: "uid-1" };

    expect(await store.read("crib-1", "pip")).toMatchObject(kept);
    expect(seen.at(-1)).toEqual([expect.objectContaining(kept)]);

    await store.write("crib-1", "uid-1", "pip", "");

    expect(seen.at(-1)).toEqual([expect.objectContaining({ ...kept, text: "" })]);
    stop();
  });

  it("moves a memory kept in a filing cabinet out of it, once", async () => {
    const store = createMemoryStore(db);

    file();
    await store.unfile("crib-1", "uid-1", "pip");

    expect(firestore.docs.get(ownPath)).toMatchObject({
      text: "The tests run with npm test.",
      writtenBy: "uid-1",
    });
    expect(firestore.docs.has(filedPath)).toBe(false);

    // A note filed under that id since isn't what it remembers.
    await store.write("crib-1", "uid-1", "pip", "Tag, then push.");
    file();
    await store.unfile("crib-1", "uid-1", "pip");

    expect(firestore.docs.get(ownPath)).toMatchObject({ text: "Tag, then push." });
    expect(firestore.docs.has(filedPath)).toBe(true);
  });

  it("leaves a note somebody else wrote where it is, and makes nothing of none", async () => {
    const store = createMemoryStore(db);

    await store.unfile("crib-1", "uid-1", "pip");
    file("uid-2");
    await store.unfile("crib-1", "uid-1", "pip");

    expect(firestore.docs.has(ownPath)).toBe(false);
    expect(firestore.docs.has(filedPath)).toBe(true);
  });
});
