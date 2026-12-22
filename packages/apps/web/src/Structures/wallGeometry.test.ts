import { describe, expect, it } from "vitest";

import type { WallView } from "../building/mode/planViews";
import { wallPieces, wallTrim } from "./wallGeometry";

const straight = [
  { x: 0, z: 0 },
  { x: 4, z: 0 },
];

const wall = (openings: WallView["openings"], tone: WallView["tone"] = "solid"): WallView => {
  return { id: "w1", house: "n1", path: straight, tone, openings };
};

const summary = (view: WallView) =>
  wallPieces(view).map((piece) => [
    piece.part,
    piece.along.map((n) => +n.toFixed(2)),
    piece.up,
    piece.tone,
  ]);

describe("wallPieces", () => {
  it("is one block for a wall with no fittings", () => {
    expect(summary(wall([]))).toEqual([["wall", [0, 4], [0, 1.25], "solid"]]);
  });

  it("cuts a door's gap and fills it, with wall above but none below", () => {
    expect(summary(wall([{ id: "o1", kind: "door", offset: 1, tone: "solid" }]))).toEqual([
      ["wall", [0, 0.69], [0, 1.25], "solid"],
      ["wall", [1.31, 4], [0, 1.25], "solid"],
      ["wall", [0.69, 1.31], [0.95, 1.25], "solid"],
      ["door", [0.69, 1.31], [0, 0.95], "solid"],
    ]);
  });

  it("cuts fittings in order along the wall, whatever order they come in", () => {
    const pieces = wallPieces(
      wall([
        { id: "o2", kind: "window", offset: 3, tone: "add" },
        { id: "o1", kind: "door", offset: 1, tone: "solid" },
      ]),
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

  it("ghosts a pending fitting in a standing wall and a whole ghost wall alike", () => {
    const pending = wall([{ id: "o1", kind: "window", offset: 2, tone: "add" }]);
    const leaving = wall([{ id: "o1", kind: "window", offset: 2, tone: "solid" }], "remove");

    expect(wallPieces(pending).map((piece) => piece.tone)).toEqual([
      "solid",
      "solid",
      "solid",
      "solid",
      "add",
    ]);
    expect(new Set(wallPieces(leaving).map((piece) => piece.tone))).toEqual(new Set(["remove"]));
  });

  it("shows a fitting with no room proud of the wall, without cutting it", () => {
    const pieces = wallPieces(wall([{ id: "o1", kind: "window", offset: 2, tone: "blocked" }]));

    expect(pieces.map((piece) => [piece.part, piece.tone, piece.depth])).toEqual([
      ["wall", "solid", 1],
      ["glass", "blocked", 1.4],
    ]);
  });
});

describe("wallTrim", () => {
  const partsOf = (view: WallView) => wallTrim(view).map(({ part }) => part);

  it("puts a footing and a coping on a plain wall, and none on one that isn't built", () => {
    expect(partsOf(wall([]))).toEqual(["footing", "coping"]);
    expect(partsOf(wall([], "add"))).toEqual([]);
  });

  it("breaks the footing at a door, so nobody steps over it", () => {
    const trim = wallTrim(wall([{ id: "o1", kind: "door", offset: 1, tone: "solid" }]));

    expect(
      trim
        .filter(({ part }) => part === "footing")
        .map(({ along }) => along.map((n) => +n.toFixed(2))),
    ).toEqual([
      [0, 0.69],
      [1.31, 4],
    ]);
  });

  it("frames a fitting once it's settled, and gives a window a sill and a cross as well", () => {
    const framesOf = (kind: "door" | "window", tone: "solid" | "add") =>
      partsOf(wall([{ id: "o1", kind, offset: 2, tone }])).filter((part) => part === "frame");

    expect(framesOf("door", "solid")).toHaveLength(3);
    expect(framesOf("window", "solid")).toHaveLength(6);
    expect(framesOf("window", "add")).toEqual([]);
  });
});
