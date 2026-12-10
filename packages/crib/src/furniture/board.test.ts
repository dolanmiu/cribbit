import { describe, expect, it } from "vitest";

import { type BoardCard, boardOf, bottomOf, cardProblem, cardsIn, namesProblem } from "./board";

const card = (id: string, extra: Partial<BoardCard> = {}): BoardCard => ({
  id,
  furnitureId: "kanban",
  title: `Card ${id}`,
  note: "",
  column: "To do",
  lane: null,
  critterId: null,
  order: 0,
  ...extra,
});

describe("boardOf", () => {
  it("shows a board nobody has laid out with the default columns and no lanes", () => {
    expect(boardOf("kanban", { layouts: [], cards: [] })).toEqual({
      furnitureId: "kanban",
      columns: ["To do", "Doing", "Done"],
      lanes: [],
      keptIn: null,
      setAtMs: null,
      cards: [],
    });
  });

  it("orders cards by lane, then column, then place, and keeps other boards' out", () => {
    const board = boardOf("kanban", {
      layouts: [
        {
          furnitureId: "kanban",
          columns: ["To do", "Done"],
          lanes: ["Web", "CLI"],
          keptIn: null,
          setAtMs: 1,
        },
      ],
      cards: [
        card("a", { lane: "CLI", order: 0 }),
        card("b", { lane: "Web", column: "Done" }),
        card("c", { lane: "Web", order: 2 }),
        card("d", { lane: "Web", order: 1 }),
        card("e", { furnitureId: "other" }),
      ],
    });

    expect(board.cards.map(({ id }) => id)).toEqual(["d", "c", "b", "a"]);
    expect(cardsIn(board, "To do", "Web").map(({ id }) => id)).toEqual(["d", "c"]);
    expect(bottomOf(board, "To do", "Web")).toBe(3);
    expect(bottomOf(board, "Done", "CLI")).toBe(0);
  });

  it("shows a card whose column or lane is gone in the board's first", () => {
    const board = boardOf("kanban", {
      layouts: [
        { furnitureId: "kanban", columns: ["Now"], lanes: ["Web"], keptIn: null, setAtMs: 1 },
      ],
      cards: [card("a", { column: "Someday", lane: "Gone" }), card("b", { lane: null })],
    });

    expect(board.cards.map(({ column, lane }) => [column, lane])).toEqual([
      ["Now", "Web"],
      ["Now", "Web"],
    ]);
  });
});

describe("namesProblem and cardProblem", () => {
  it("holds columns and lanes to a few short, different names", () => {
    expect(namesProblem(["To do", "Done"], "columns")).toBeNull();
    expect(namesProblem([], "lanes")).toBeNull();
    expect(namesProblem([], "columns")).toBe("A board needs at least one column.");
    expect(namesProblem(["a", "b", "c", "d", "e", "f", "g"], "lanes")).toBe(
      "A board has at most 6 lanes.",
    );
    expect(namesProblem([" "], "columns")).toBe("Name each of the columns in 1 to 40 characters.");
    expect(namesProblem(["Web", "Web"], "lanes")).toBe("Name each of the lanes differently.");
  });

  it("asks for a title and a note of a paragraph or so", () => {
    expect(cardProblem({ title: "Ship it", note: "" })).toBeNull();
    expect(cardProblem({ title: " ", note: "" })).toBe(
      "Give the card a title of 1 to 200 characters.",
    );
    expect(cardProblem({ title: "Ship it", note: "x".repeat(1001) })).toBe(
      "Keep the card's note to 1000 characters.",
    );
  });
});
