import { describe, expect, it } from "vitest";

import { pathLength } from "@cribbit/crib/ground";

import { p } from "../planFixtures.test-utils";
import { shapeStroke } from "./shapeStroke";

/** Points every 0.1 along a straight line, as a pointer drag would report them. */
const drag = (from: { x: number; z: number }, to: { x: number; z: number }) => {
  const steps = Math.round(Math.hypot(to.x - from.x, to.z - from.z) / 0.1);

  return Array.from({ length: steps + 1 }, (_, step) => ({
    x: from.x + ((to.x - from.x) * step) / steps,
    z: from.z + ((to.z - from.z) * step) / steps,
  }));
};

describe("shapeStroke", () => {
  it("takes a short stroke as a click, not a wall", () => {
    expect(shapeStroke([p(0, 0), p(0.2, 0)], false)).toEqual([]);
    expect(shapeStroke([p(0, 0), p(0.2, 0)], true)).toEqual([]);
  });

  it("builds a straight wall between the ends when asked for one", () => {
    expect(shapeStroke([p(0, 0), p(1, 0.8), p(2, 0)], true)).toEqual([[p(0, 0), p(2, 0)]]);
  });

  it("irons a hand's wobble out of a roughly straight drag", () => {
    const wobbly = drag(p(0, 0), p(3, 0)).map((point, index) => ({
      x: point.x,
      z: index % 2 === 0 ? 0.04 : -0.04,
    }));
    const [wall] = shapeStroke([p(0, 0), ...wobbly.slice(1, -1), p(3, 0)], false);

    expect(wall).toEqual([p(0, 0), p(3, 0)]);
  });

  it("splits a room drawn in one stroke at its corners", () => {
    const outline = [
      ...drag(p(0, 0), p(2, 0)),
      ...drag(p(2, 0), p(2, 2)).slice(1),
      ...drag(p(2, 2), p(0, 2)).slice(1),
      ...drag(p(0, 2), p(0, 0)).slice(1),
    ];

    expect(shapeStroke(outline, false)).toEqual([
      [p(0, 0), p(2, 0)],
      [p(2, 0), p(2, 2)],
      [p(2, 2), p(0, 2)],
      [p(0, 2), p(0, 0)],
    ]);
  });

  it("keeps a curved drag as one smooth wall, closing a loop seamlessly", () => {
    const circle = Array.from({ length: 41 }, (_, step) => {
      const angle = (step / 40) * Math.PI * 2;

      return p(Math.cos(angle) * 1.5, Math.sin(angle) * 1.5);
    });
    const pieces = shapeStroke([...circle.slice(0, -1), circle[0]], false);

    expect(pieces).toHaveLength(1);
    expect(pieces[0][0]).toEqual(pieces[0][pieces[0].length - 1]);
    expect(pathLength(pieces[0])).toBeCloseTo(Math.PI * 3, 0);
  });
});
