import { describe, expect, it } from "vitest";

import type { Patch, Vec2 } from "@punktown/crib/ground";

import { cutOut, isWithin } from "./cutOut";

/** A patch squared up, from one corner to the one across from it. */
const square = (from: number, to: number): Patch => [
  { x: from, z: from },
  { x: to, z: from },
  { x: to, z: to },
  { x: from, z: to },
];

const areaOf = (patch: Patch): number =>
  Math.abs(
    patch.reduce((sum, { x, z }, index) => {
      const next = patch[(index + 1) % patch.length];

      return sum + x * next.z - next.x * z;
    }, 0) / 2,
  );
const allOf = (patches: readonly Patch[]) => patches.reduce((sum, each) => sum + areaOf(each), 0);

const places = Array.from({ length: 81 }, (_, index): Vec2 => ({
  x: 0.25 + (index % 9) * 0.44,
  z: 0.25 + Math.floor(index / 9) * 0.44,
}));

describe("cutOut", () => {
  it("leaves all of a patch but its holes, in pieces that never lie over each other", () => {
    const floor = square(0, 4);
    const holes = [square(1, 2), [...square(2.5, 3)].reverse()];
    const left = cutOut(floor, holes);

    expect(allOf(left)).toBeCloseTo(16 - 1 - 0.25);

    for (const at of places) {
      const isInHole = holes.some((hole) => isWithin(hole, at));

      expect(left.filter((piece) => isWithin(piece, at)).length).toBe(isInHole ? 0 : 1);
    }
  });

  it("takes only what's inside a patch from it, and leaves one it doesn't touch whole", () => {
    expect(allOf(cutOut(square(0, 4), [square(3, 6)]))).toBeCloseTo(15);
    expect(cutOut(square(0, 4), [square(5, 6)])).toEqual([square(0, 4)]);
    expect(cutOut(square(1, 2), [square(0, 4)])).toEqual([]);
  });
});
