import { describe, expect, it } from "vitest";

import { isStepBlocked } from "../navigation/navNeighbours";
import { p } from "../planFixtures.test-utils";
import { entryAlong, type Fixture, fixtureOutline, fixtureUnder, stopAtFixtures } from "./fixtures";

const shed: Fixture = {
  name: "the shed",
  shape: { kind: "box", minX: 0, maxX: 2, minZ: 0, maxZ: 1 },
};
const pond: Fixture = {
  name: "the pond",
  shape: { kind: "oval", at: p(0, 0), radiusX: 2, radiusZ: 1 },
};

describe("fixtures", () => {
  it("finds where a line first comes up to a box or an oval, and misses what it passes", () => {
    expect(entryAlong(shed, p(-2, 0.5), p(2, 0.5))).toBeCloseTo(0.5);
    expect(entryAlong(shed, p(-2, 0.5), p(2, 0.5), 0.5)).toBeCloseTo(0.375);
    expect(entryAlong(shed, p(1, 0.5), p(4, 0.5))).toBe(0);
    expect(entryAlong(shed, p(-2, 2), p(4, 2))).toBeNull();
    expect(entryAlong(shed, p(-2, 1), p(4, 1))).toBeNull();

    expect(entryAlong(pond, p(-4, 0), p(4, 0))).toBeCloseTo(0.25);
    expect(entryAlong(pond, p(0, -3), p(0, 3))).toBeCloseTo(2 / 6);
    expect(entryAlong(pond, p(-4, 1.2), p(4, 1.2))).toBeNull();
    expect(entryAlong(pond, p(0, 0.5), p(0, 3))).toBe(0);
  });

  it("finds what a piece would stand on, keeping to an oval's curve rather than its corners", () => {
    const at = (x: number, z: number) => ({ minX: x, maxX: x + 0.4, minZ: z, maxZ: z + 0.4 });

    expect(fixtureUnder(at(1.8, 0.8), [shed, pond])).toBe(shed);
    expect(fixtureUnder(at(-1, -0.2), [shed, pond])).toBe(pond);
    expect(fixtureUnder(at(-2.1, 0.7), [shed, pond])).toBeNull();
    expect(fixtureUnder(at(2.1, 0), [shed, pond])).toBeNull();
  });

  it("stops a stroke at the first thing it meets, and builds nothing after", () => {
    const { paths, stoppedAt } = stopAtFixtures(
      [
        [p(-3, 0.5), p(-1, 0.5)],
        [p(-1, 0.5), p(1, 0.5)],
        [p(1, 0.5), p(1, 3)],
      ],
      [shed],
      0.1,
      0.35,
    );

    const rounded = paths.map((path) =>
      path.map(({ x, z }) => `${+x.toFixed(3)},${+z.toFixed(3)}`),
    );

    expect(rounded).toEqual([
      ["-3,0.5", "-1,0.5"],
      ["-1,0.5", "-0.1,0.5"],
    ]);
    expect(stoppedAt).toBe(shed);
    expect(stopAtFixtures([[p(-0.2, 3), p(4, 3)]], [shed], 0.1, 0.35)).toEqual({
      paths: [[p(-0.2, 3), p(4, 3)]],
      stoppedAt: null,
    });
  });

  it("rings an oval with edges nobody can walk through, just outside it", () => {
    const ring = fixtureOutline(pond, 0.3);

    expect(isStepBlocked(ring, p(0, 0), p(0, 1.4))).toBe(true);
    expect(isStepBlocked(ring, p(-2.4, 0), p(-2.4, -0.2))).toBe(false);
    expect(isStepBlocked(ring, p(-3, 0), p(3, 0))).toBe(true);
    expect(isStepBlocked(ring, p(-3, 1.5), p(3, 1.5))).toBe(false);
  });
});
