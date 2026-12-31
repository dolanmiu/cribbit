import { describe, expect, it } from "vitest";

import { type BoardCard, boardOf } from "@punktown/crib";

import { boardFace, boardPicture } from "./boardPicture";

const card = (id: string, extra: Partial<BoardCard> = {}): BoardCard => ({
  id,
  furnitureId: "kanban",
  title: `Card ${id}`,
  note: "",
  column: "To do",
  lane: null,
  critterId: null,
  order: Number(id),
  ...extra,
});

describe("boardPicture", () => {
  it("splits the face into the board's columns under a header, one row with no lanes", () => {
    const picture = boardPicture(
      boardOf("kanban", {
        layouts: [],
        cards: [card("1", { critterId: "pip" }), card("2", { column: "Done" })],
      }),
    );

    expect(picture.columns.map(({ name }) => name)).toEqual(["To do", "Doing", "Done"]);
    expect(picture.lanes).toEqual([]);
    expect(picture.cells.map(({ cards }) => cards)).toEqual([
      [{ title: "Card 1", taken: true }],
      [],
      [{ title: "Card 2", taken: false }],
    ]);
    expect(picture.cells[0]).toMatchObject({ x: 0, y: boardFace.header });
  });

  it("gives each swim lane a row beside its name, and counts the cards that don't fit", () => {
    const crowded = Array.from({ length: 9 }, (_, index) => card(String(index), { lane: "Web" }));
    const picture = boardPicture(
      boardOf("kanban", {
        layouts: [
          {
            furnitureId: "kanban",
            columns: ["To do", "Done"],
            lanes: ["Web", "CLI"],
            keptIn: null,
            setAtMs: 1,
          },
        ],
        cards: [...crowded, card("20", { lane: "CLI", column: "Done" })],
      }),
    );

    expect(picture.lanes.map(({ name }) => name)).toEqual(["Web", "CLI"]);
    expect(picture.columns[0].x).toBe(boardFace.gutter);
    expect(picture.cells).toHaveLength(4);
    expect(picture.cells[0].cards).toHaveLength(3);
    expect(picture.cells[0].more).toBe(6);
    expect(picture.cells[3]).toMatchObject({ column: 1, more: 0, cards: [{ title: "Card 20" }] });
  });
});
