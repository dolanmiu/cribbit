import { describe, expect, it } from "vitest";

import { createSegment } from "../building/walls/wallSegment";
import { placeSegment, wallBoxes, wallSize } from "./wallGeometry";

describe("placeSegment", () => {
  it("centres a wall on its segment and turns it to run along it", () => {
    expect(placeSegment(createSegment({ x: 2, z: 1 }, { x: 3, z: 1 }))).toEqual({
      x: 2.5,
      z: 1,
      angle: -0,
      length: 1,
    });
    expect(placeSegment(createSegment({ x: 0, z: 0 }, { x: 0, z: 1 })).angle).toBeCloseTo(
      -Math.PI / 2,
    );
    expect(placeSegment(createSegment({ x: 0, z: 0 }, { x: 1, z: 1 })).length).toBeCloseTo(
      Math.SQRT2,
    );
  });
});

describe("wallBoxes", () => {
  it("is one solid box without a fitting", () => {
    expect(wallBoxes(1, null)).toEqual([
      { part: "wall", along: 0, up: wallSize.height / 2, length: 1, height: wallSize.height },
    ]);
  });

  it("frames a door on three sides, leaving the floor open", () => {
    const boxes = wallBoxes(1, "door");

    expect(boxes.map((box) => box.part)).toEqual(["wall", "wall", "wall", "door"]);
    expect(boxes.at(-1)).toMatchObject({ along: 0, up: 0.475, height: 0.95 });
  });

  it("frames a window on all four sides", () => {
    const boxes = wallBoxes(Math.SQRT2, "window");
    const [left, right] = boxes;

    expect(boxes.map((box) => box.part)).toEqual(["wall", "wall", "wall", "wall", "glass"]);
    expect(left.along).toBeCloseTo(-right.along);
    expect(left.length + right.length + 0.56).toBeCloseTo(Math.SQRT2);
  });
});
