import { describe, expect, it } from "vitest";

import { joinRibbons, ribbonArrays } from "./ribbon";

const p = (x: number, z: number) => ({ x, z });

/** The face normal each triangle is wound towards, so tests can check faces point outwards. */
const triangleFacings = ({ positions, indices }: ReturnType<typeof ribbonArrays>) => {
  const corner = (index: number) => [0, 1, 2].map((axis) => positions[index * 3 + axis]);

  return Array.from({ length: indices.length / 3 }, (_, triangle) => {
    const [a, b, c] = indices.slice(triangle * 3, triangle * 3 + 3).map(corner);
    const u = b.map((value, axis) => value - a[axis]);
    const v = c.map((value, axis) => value - a[axis]);

    return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  });
};

describe("ribbonArrays", () => {
  it("builds both faces, a top and two ends for a straight band", () => {
    const ribbon = ribbonArrays([p(0, 0), p(2, 0)], [0, 2], [0, 1], 0.2);

    // One quad each for the two sides, the top and the two ends.
    expect(ribbon.positions).toHaveLength(5 * 4 * 3);
    expect(ribbon.indices).toHaveLength(5 * 6);
    expect([...ribbon.positions.slice(0, 3)].map((value) => +value.toFixed(3))).toEqual([
      0, 0, 0.1,
    ]);
  });

  it("winds every face to point the way its normals do", () => {
    const ribbon = ribbonArrays([p(0, 0), p(2, 0), p(3, 1)], [0.5, 3], [0.2, 1], 0.2);
    const facings = triangleFacings(ribbon);

    facings.forEach((facing, triangle) => {
      const corner = ribbon.indices[triangle * 3];
      const normal = [0, 1, 2].map((axis) => ribbon.normals[corner * 3 + axis]);

      expect(facing.reduce((sum, value, axis) => sum + value * normal[axis], 0)).toBeGreaterThan(0);
    });
  });

  it("keeps a bent band the same thickness round its bend", () => {
    const ribbon = ribbonArrays([p(0, 0), p(2, 0), p(2, 2)], [0, 4], [0, 1], 0.2);
    // The first side quad's far corner sits on the mitre at the bend.
    const mitre = [...ribbon.positions.slice(3, 6)].map((value) => +value.toFixed(3));

    expect(mitre).toEqual([1.9, 0, 0.1]);
  });
});

describe("joinRibbons", () => {
  it("draws several bands as one, each triangle still on its own band's corners", () => {
    const first = ribbonArrays([p(0, 0), p(2, 0)], [0, 2], [0, 1], 0.2);
    const second = ribbonArrays([p(0, 3), p(2, 3)], [0, 2], [0, 1], 0.2);
    const joined = joinRibbons([first, second]);
    const corners = first.positions.length / 3;

    expect(joined.positions).toHaveLength(first.positions.length + second.positions.length);
    expect(joined.uvs).toHaveLength(first.uvs.length + second.uvs.length);
    expect(joined.indices.slice(first.indices.length)).toEqual(
      second.indices.map((index) => index + corners),
    );
  });
});
