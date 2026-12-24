import { describe, expect, it } from "vitest";

import type { WallView } from "../building/plan/planView";
import { wallPieces, wallTrim } from "./wallGeometry";

const straight = [
  { x: 0, z: 0 },
  { x: 4, z: 0 },
];

const wall = (...openings: WallView["openings"]): WallView => {
  return { id: "w1", house: "n1", path: straight, openings };
};

const summary = (view: WallView) =>
  wallPieces(view).map((piece) => [piece.part, piece.along.map((n) => +n.toFixed(2)), piece.up]);

describe("wallPieces", () => {
  it("is one block for a wall with no fittings", () => {
    expect(summary(wall())).toEqual([["wall", [0, 4], [0, 1.25]]]);
  });

  it("cuts a door's gap and fills it, with wall above but none below", () => {
    expect(summary(wall({ id: "o1", kind: "door", offset: 1 }))).toEqual([
      ["wall", [0, 0.69], [0, 1.25]],
      ["wall", [1.31, 4], [0, 1.25]],
      ["wall", [0.69, 1.31], [0.95, 1.25]],
      ["door", [0.69, 1.31], [0, 0.95]],
    ]);
  });

  it("cuts fittings in order along the wall, whatever order they come in", () => {
    const pieces = wallPieces(
      wall({ id: "o2", kind: "window", offset: 3 }, { id: "o1", kind: "door", offset: 1 }),
    );

    expect(
      pieces
        .filter((piece) => piece.up[0] === 0 && piece.part === "wall")
        .map((piece) => piece.along.map((n) => +n.toFixed(2))),
    ).toEqual([
      [0, 0.69],
      [1.31, 2.72],
      [3.28, 4],
      [2.72, 3.28],
    ]);
  });
});

describe("wallTrim", () => {
  const partsOf = (view: WallView) => wallTrim(view).map(({ part }) => part);

  it("puts a footing and a coping on a plain wall", () => {
    expect(partsOf(wall())).toEqual(["footing", "coping"]);
  });

  it("breaks the footing at a door, so nobody steps over it", () => {
    const trim = wallTrim(wall({ id: "o1", kind: "door", offset: 1 }));

    expect(
      trim
        .filter(({ part }) => part === "footing")
        .map(({ along }) => along.map((n) => +n.toFixed(2))),
    ).toEqual([
      [0, 0.69],
      [1.31, 4],
    ]);
  });

  it("frames a fitting, and gives a window a sill and a cross as well", () => {
    const framesOf = (kind: "door" | "window") =>
      partsOf(wall({ id: "o1", kind, offset: 2 })).filter((part) => part === "frame");

    expect(framesOf("door")).toHaveLength(3);
    expect(framesOf("window")).toHaveLength(6);
  });
});
