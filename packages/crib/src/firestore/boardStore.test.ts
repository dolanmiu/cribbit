import { afterEach, describe, expect, it, vi } from "vitest";

import type { Boards } from "../furniture/board";
import { createBoardStore } from "./boardStore";
import { db, firestore, resetFirestore } from "./fakeFirestore.test-utils";

vi.mock(
  "firebase/firestore",
  async () => (await import("./fakeFirestore.test-utils")).firestore.module,
);

afterEach(resetFirestore);

const card = {
  id: "c1",
  furnitureId: "kanban",
  title: "Wire up the calendar",
  note: "Google Calendar",
  column: "To do",
  lane: null,
  critterId: null,
  order: 0,
};

describe("createBoardStore", () => {
  it("lays out a board and writes its cards as the player, and follows both", async () => {
    const store = createBoardStore(db);
    const seen: Boards[] = [];
    const stop = store.watch("crib-1", (boards) => seen.push(boards), vi.fn());

    await store.lay("crib-1", "uid-1", {
      furnitureId: "kanban",
      columns: ["Now", "Later"],
      lanes: ["Web"],
      keptIn: null,
    });
    await store.write("crib-1", "uid-1", card);
    await store.write("crib-1", "uid-2", { ...card, column: "Later" });

    expect(firestore.docs.get("cribs/crib-1/boards/kanban")).toMatchObject({ setBy: "uid-1" });
    expect(firestore.docs.get("cribs/crib-1/cards/c1")).toMatchObject({
      column: "Later",
      writtenBy: "uid-2",
    });
    expect(seen.at(-1)).toEqual({
      layouts: [
        {
          furnitureId: "kanban",
          columns: ["Now", "Later"],
          lanes: ["Web"],
          keptIn: null,
          setAtMs: firestore.stampedAt,
        },
      ],
      cards: [{ ...card, column: "Later" }],
    });

    await store.remove("crib-1", "c1");

    expect((await store.read("crib-1")).cards).toEqual([]);
    stop();
  });

  it("copies a board whole, leaving none of its old cards and none of another board's", async () => {
    const store = createBoardStore(db);
    const keptIn = {
      where: "https://www.notion.so/Roadmap",
      wiring: "Notion: the Roadmap database",
      everyMinutes: 60,
      critterId: "pip",
    };

    await store.write("crib-1", "uid-1", card);
    await store.write("crib-1", "uid-1", { ...card, id: "other", furnitureId: "elsewhere" });
    await store.copy(
      "crib-1",
      "uid-2",
      { furnitureId: "kanban", columns: ["Backlog", "Shipped"], lanes: [], keptIn },
      [
        { ...card, id: "n1", title: "From Notion", column: "Backlog" },
        { ...card, id: "n2", title: "Also from Notion", column: "Shipped" },
      ],
    );

    const { layouts, cards } = await store.read("crib-1");

    expect(layouts).toEqual([
      expect.objectContaining({ furnitureId: "kanban", columns: ["Backlog", "Shipped"], keptIn }),
    ]);
    expect(cards.map(({ id }) => id).sort()).toEqual(["n1", "n2", "other"]);
    expect(firestore.docs.get("cribs/crib-1/cards/n1")).toMatchObject({ writtenBy: "uid-2" });
  });
});
