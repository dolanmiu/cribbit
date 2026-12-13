import { describe, expect, it } from "vitest";

import { deliveryLine, hitchLines, roomLines } from "./shopWords";

describe("deliveryLine", () => {
  it("says how much came and every place it was put away", () => {
    expect(deliveryLine({ delivered: { milk: 2, peas: 1, rice: 1 }, refused: null })).toBe(
      "Delivered! 4 groceries put away in the fridge, the freezer and the pantry.",
    );
  });

  it("says where the acorns ran out, and what came before then", () => {
    expect(deliveryLine({ delivered: { milk: 1 }, refused: "chicken" })).toBe(
      "Delivered! 1 grocery put away in the fridge. The crib ran short of acorns at the chicken, so the rest is still in the basket.",
    );
    expect(deliveryLine({ delivered: {}, refused: "rice" })).toBe(
      "The crib ran short of acorns at the rice, so the rest is still in the basket.",
    );
  });
});

describe("hitchLines", () => {
  it("names what's short and what won't fit", () => {
    const lines = roomLines({ milk: 32 }, {}, ["fridge"]);

    expect(
      hitchLines(
        {
          short: 1,
          overfull: [
            { keeping: "chilled", over: 2 },
            { keeping: "frozen", over: 1 },
          ],
        },
        lines,
      ),
    ).toEqual([
      "That's 1 acorn more than the crib has.",
      "2 things more than the fridge has room for.",
      "Nothing to keep things frozen in: put a freezer in the crib first.",
    ]);
  });
});

describe("roomLines", () => {
  it("counts what's kept and what's coming against the room for each", () => {
    expect(roomLines({ milk: 2 }, { eggs: 3, rice: 1 }, ["fridge", "fridge", "pantry"])).toEqual([
      { keeping: "chilled", kept: 3, adding: 2, room: 60 },
      { keeping: "frozen", kept: 0, adding: 0, room: 0 },
      { keeping: "dry", kept: 1, adding: 0, room: 40 },
    ]);
  });
});
