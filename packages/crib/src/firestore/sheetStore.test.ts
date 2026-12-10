import { afterEach, describe, expect, it, vi } from "vitest";

import type { Sheet } from "../furniture/sheets";
import { db, firestore, resetFirestore } from "./fakeFirestore.test-utils";
import { createSheetStore } from "./sheetStore";

vi.mock(
  "firebase/firestore",
  async () => (await import("./fakeFirestore.test-utils")).firestore.module,
);

afterEach(resetFirestore);

const note = {
  id: "s1",
  furnitureId: "cabinet",
  title: "Releasing",
  text: "Tag it, then let CI publish it.",
  keptIn: null,
  critterId: "pip",
};

describe("createSheetStore", () => {
  it("writes a sheet as the player, follows it, and takes it away", async () => {
    const store = createSheetStore(db);
    const seen: Sheet[][] = [];
    const stop = store.watch("crib-1", (sheets) => seen.push(sheets), vi.fn());

    await store.write("crib-1", "uid-1", note);
    await store.write("crib-1", "uid-2", { ...note, text: "Tag it." });

    expect(firestore.docs.get("cribs/crib-1/sheets/s1")).toMatchObject({
      text: "Tag it.",
      writtenBy: "uid-2",
    });
    expect(seen.at(-1)).toEqual([{ ...note, text: "Tag it.", writtenAtMs: firestore.stampedAt }]);

    await store.remove("crib-1", "s1");

    expect(await store.read("crib-1")).toEqual([]);
    stop();
  });
});
