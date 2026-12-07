import { describe, expect, it } from "vitest";

import { cross, heading, normalise, perpendicular, scale, turnBetween } from "./vec2";

describe("vec2", () => {
  it("normalises directions and leaves a zero vector at zero", () => {
    const unit = normalise({ x: 3, z: 4 });

    expect(unit.x).toBeCloseTo(0.6);
    expect(unit.z).toBeCloseTo(0.8);
    expect(normalise({ x: 0, z: 0 })).toEqual({ x: 0, z: 0 });
  });

  it("measures turns between directions, whichever way they turn", () => {
    const east = { x: 1, z: 0 };

    expect(turnBetween(east, east)).toBe(0);
    expect(turnBetween(east, { x: 0, z: 1 })).toBeCloseTo(Math.PI / 2);
    expect(turnBetween(east, { x: 0, z: -1 })).toBeCloseTo(Math.PI / 2);
    expect(turnBetween(east, scale(east, -1))).toBeCloseTo(Math.PI);
  });

  it("turns a quarter turn anticlockwise in x–z", () => {
    const side = perpendicular({ x: 1, z: 0 });

    expect(side.x).toBeCloseTo(0);
    expect(side.z).toBe(1);
    expect(cross({ x: 1, z: 0 }, side)).toBe(1);
    expect(heading(side)).toBeCloseTo(Math.PI / 2);
  });
});
