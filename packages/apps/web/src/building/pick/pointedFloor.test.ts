import { describe, expect, it } from "vitest";

import { emptyPlan, meadowGrid } from "@punktown/crib/ground";
import { nearPlots, townWith } from "@punktown/crib/testing/sampleTown";

import { footOf } from "../../town/size";
import type { Opening } from "../../TownHouses/openHouses";
import { pointedFloor } from "./pointedFloor";
import type { Ray, Vec3 } from "./prism";

const [plot] = nearPlots;
const { middle } = meadowGrid.plots[plot];
const home = { town: townWith({ [plot]: 3 }), drawn: emptyPlan };

/** Looking down from the front of the meadow, as the view first does, at somewhere so far up from the middle of the house. */
const lookingAt = (up: number, back = 0): Ray => {
  const at: Vec3 = { x: middle.x - back, y: up, z: middle.z - back };
  const from: Vec3 = { x: at.x + 6, y: up + 7, z: at.z + 6 };

  return { from, way: { x: at.x - from.x, y: at.y - from.y, z: at.z - from.z } };
};

const floorAt = (ray: Ray, floor: number | null): number | null => {
  const opening: Opening | null = floor === null ? null : { floor, capped: false };

  return pointedFloor(home, ray, () => opening)?.storey ?? null;
};

describe("pointedFloor", () => {
  it("points at whichever storey of a shut house it meets first", () => {
    expect(floorAt(lookingAt(0.2), null)).toBe(0);
    expect(floorAt(lookingAt(footOf(3)), null)).toBe(2);
  });

  it("stays on the floor it opened while the pointer keeps still, though what it was on is gone", () => {
    for (const up of Array.from({ length: 20 }, (_, step) => step * 0.18)) {
      const opened = floorAt(lookingAt(up), null);

      if (opened !== null) {
        expect(floorAt(lookingAt(up), opened), `pointing ${up} up`).toBe(opened);
      }
    }
  });

  it("goes up by the walls left standing at the back, and down by the storeys still shut", () => {
    expect(floorAt(lookingAt(0.01), 0)).toBe(0);
    expect(floorAt(lookingAt(footOf(1) + 0.5, 0.75), 0)).toBe(1);
    expect(floorAt(lookingAt(footOf(2) - 0.6, -0.75), 2)).toBe(1);
  });

  it("points at nothing out on the grass", () => {
    const away = lookingAt(0);

    expect(
      pointedFloor(home, { ...away, from: { ...away.from, x: away.from.x + 5 } }, () => null),
    ).toBeNull();
  });
});
