import { describe, expect, it } from "vitest";

import {
  closestOnPath,
  directionAlong,
  joinPaths,
  pathLength,
  pointAlong,
  reversePath,
  signedArea,
  slicePath,
} from "./polyline";

const bend = [
  { x: 0, z: 0 },
  { x: 2, z: 0 },
  { x: 2, z: 3 },
];

describe("polyline", () => {
  it("measures and walks a path, clamping to its ends", () => {
    expect(pathLength(bend)).toBe(5);
    expect(pointAlong(bend, 1)).toEqual({ x: 1, z: 0 });
    expect(pointAlong(bend, 3)).toEqual({ x: 2, z: 1 });
    expect(pointAlong(bend, -1)).toEqual({ x: 0, z: 0 });
    expect(pointAlong(bend, 9)).toEqual({ x: 2, z: 3 });
  });

  it("skips repeated points, so a path always has a direction", () => {
    const stutter = [bend[0], bend[0], bend[1]];

    expect(pointAlong(stutter, 0)).toEqual({ x: 0, z: 0 });
    expect(directionAlong(stutter, 0)).toEqual({ x: 1, z: 0 });
    expect(directionAlong(bend, 4)).toEqual({ x: 0, z: 1 });
  });

  it("slices out a stretch, keeping the corners inside it", () => {
    expect(slicePath(bend, 1, 4)).toEqual([
      { x: 1, z: 0 },
      { x: 2, z: 0 },
      { x: 2, z: 2 },
    ]);
    expect(slicePath(bend, 2, 5)).toEqual([
      { x: 2, z: 0 },
      { x: 2, z: 3 },
    ]);
  });

  it("finds the nearest point on a path and how far along it lies", () => {
    expect(closestOnPath(bend, { x: 3, z: 2 })).toEqual({
      offset: 4,
      at: { x: 2, z: 2 },
      distance: 1,
    });
    expect(closestOnPath([bend[0], bend[0]], { x: 0, z: 2 })).toEqual({
      offset: 0,
      at: { x: 0, z: 0 },
      distance: 2,
    });
  });

  it("reverses and joins paths without doubling the joint", () => {
    expect(reversePath(bend)).toEqual([bend[2], bend[1], bend[0]]);
    expect(joinPaths(bend, reversePath(bend))).toHaveLength(5);
  });

  it("signs an outline's area by which way round it runs", () => {
    const square = [
      { x: 0, z: 0 },
      { x: 2, z: 0 },
      { x: 2, z: 2 },
      { x: 0, z: 2 },
    ];

    expect(signedArea(square)).toBe(4);
    expect(signedArea(reversePath(square))).toBe(-4);
  });
});
