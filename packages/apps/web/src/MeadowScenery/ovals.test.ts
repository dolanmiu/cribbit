import { describe, expect, it } from "vitest";

import { hills } from "@cribbit/crib/ground";

import { landAt, terraceEdge, terracesOf } from "./ovals";

describe("terracesOf", () => {
  it("stacks each hill in lawns that climb and narrow", () => {
    hills.map(terracesOf).forEach((terraces) => {
      expect(terraces.length).toBeGreaterThan(1);

      terraces.slice(1).forEach((terrace, index) => {
        expect(terrace.top).toBeGreaterThan(terraces[index].top);
        expect(terrace.radiusX).toBeLessThan(terraces[index].radiusX);
      });
    });
  });
});

describe("terraceEdge", () => {
  it("closes, and never strays outside the oval that walls and critters keep off", () => {
    const [terrace] = terracesOf(hills[0]);
    const edge = terraceEdge(terrace, 0);

    expect(edge.at(-1)?.x).toBeCloseTo(edge[0].x, 10);
    expect(edge.at(-1)?.z).toBeCloseTo(edge[0].z, 10);
    edge.forEach(({ x, z }) => {
      expect(
        Math.hypot((x - terrace.at.x) / terrace.radiusX, (z - terrace.at.z) / terrace.radiusZ),
      ).toBeLessThanOrEqual(1.0001);
    });
  });
});

describe("landAt", () => {
  it("is the highest terrace over a place, and the ground anywhere else", () => {
    const terraces = terracesOf(hills[0]);
    const highest = terraces[terraces.length - 1];

    expect(landAt(highest.at, 0)).toBe(highest.top);
    expect(landAt({ x: 0.5, z: 0.5 }, -0.05)).toBe(-0.05);
  });
});
