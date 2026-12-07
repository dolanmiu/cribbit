import { describe, expect, it } from "vitest";

import { pathCrossings, segmentCrossing } from "./crossings";

const p = (x: number, z: number) => ({ x, z });

describe("segmentCrossing", () => {
  it("finds where two segments cross as fractions along each", () => {
    expect(segmentCrossing(p(0, 0), p(4, 0), p(1, -1), p(1, 1))).toEqual({ t: 0.25, u: 0.5 });
  });

  it("counts segments that only touch at an end", () => {
    expect(segmentCrossing(p(0, 0), p(2, 0), p(2, 0), p(2, 2))).toEqual({ t: 1, u: 0 });
  });

  it("misses segments that stop short or run parallel", () => {
    expect(segmentCrossing(p(0, 0), p(1, 0), p(2, -1), p(2, 1))).toBeNull();
    expect(segmentCrossing(p(0, 0), p(4, 0), p(1, 1), p(1, 3))).toBeNull();
    expect(segmentCrossing(p(0, 0), p(4, 0), p(0, 1), p(4, 1))).toBeNull();
  });
});

describe("pathCrossings", () => {
  it("lists every crossing with its offset along both paths", () => {
    const zigzag = [p(0, -1), p(1, 1), p(2, -1)];

    expect(pathCrossings([p(0, 0), p(3, 0)], zigzag)).toEqual([
      { at: p(0.5, 0), offsetA: 0.5, offsetB: Math.hypot(0.5, 1) },
      { at: p(1.5, 0), offsetA: 1.5, offsetB: Math.hypot(1, 2) + Math.hypot(0.5, 1) },
    ]);
  });

  it("reports a crossing through a shared corner once", () => {
    const corner = [p(0, -1), p(1, 0), p(2, -1)];

    expect(pathCrossings([p(1, -2), p(1, 2)], corner)).toHaveLength(1);
  });
});
