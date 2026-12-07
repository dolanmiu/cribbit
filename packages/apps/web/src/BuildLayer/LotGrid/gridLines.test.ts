import { describe, expect, it } from "vitest";

import { gridLinePositions } from "./gridLines";

describe("gridLinePositions", () => {
  it("draws one line per grid line across the whole lot", () => {
    const positions = gridLinePositions({ minX: 0, minZ: 0, maxX: 2, maxZ: 1 }, 0.5);

    // Three lines along z and two along x, each two points of three numbers.
    expect(positions).toHaveLength((3 + 2) * 6);
    expect([...positions.slice(0, 6)]).toEqual([0, 0.5, 0, 0, 0.5, 1]);
    expect([...positions.slice(-6)]).toEqual([0, 0.5, 1, 2, 0.5, 1]);
  });
});
