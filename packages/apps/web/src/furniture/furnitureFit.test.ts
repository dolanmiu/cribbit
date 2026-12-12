import { describe, expect, it } from "vitest";

import { meadowLot } from "../building/lot/meadowLot";
import { emptyPlan } from "../building/plan/buildPlan";
import { built, p } from "../building/planFixtures.test-utils";
import { footprintOf, groundSize, quarterTurn } from "./footprint";
import { type FurnitureWorld, misfitOf } from "./furnitureFit";

const world: FurnitureWorld = { lot: meadowLot, plan: emptyPlan, furniture: [] };
const bed = (x: number, z: number, rotation = 0) =>
  ({ id: null, kind: "bed", at: p(x, z), rotation }) as const;

describe("footprints", () => {
  it("lies a piece across when it's turned a quarter, and back when turned again", () => {
    expect(groundSize("bed", 0)).toEqual({ width: 0.8, depth: 1.2 });
    expect(groundSize("bed", quarterTurn)).toEqual({ width: 1.2, depth: 0.8 });
    expect(groundSize("bed", 2 * quarterTurn)).toEqual({ width: 0.8, depth: 1.2 });
    expect(footprintOf(bed(0, 5, quarterTurn))).toEqual({
      minX: -0.6,
      maxX: 0.6,
      minZ: 4.6,
      maxZ: 5.4,
    });
  });
});

describe("misfitOf", () => {
  it("lets a piece stand anywhere on the meadow, out to its very edge", () => {
    expect(misfitOf(bed(0, 5), world)).toBeNull();
    expect(misfitOf(bed(-13.5, 9.3), world)).toBeNull();
    expect(misfitOf(bed(12, -9.3), world)).toBeNull();
  });

  it("keeps every piece on the meadow, however it's turned", () => {
    expect(misfitOf(bed(-13.7, 0), world)).toBe("off the lot");
    expect(misfitOf(bed(13.5, 0), world)).toBeNull();
    expect(misfitOf(bed(13.5, 0, quarterTurn), world)).toBe("off the lot");
  });

  it("keeps pieces off the meadow's own things: the work yard, the break spots, the pond, the hills and the trees", () => {
    expect(misfitOf(bed(2, -1.5), world)).toBe("on a fixture");
    expect(misfitOf(bed(-4.4, 1.7), world)).toBe("on a fixture");
    expect(misfitOf(bed(2.8, -5.3), world)).toBe("on a fixture");
    expect(misfitOf(bed(-6.5, -4.5), world)).toBe("on a fixture");
    expect(misfitOf(bed(-9, -6), world)).toBe("on a fixture");
    expect(misfitOf(bed(-12, -8.5), world)).toBeNull();
  });

  it("keeps a piece out of walls, and close enough to sit against one", () => {
    const walled = { ...world, plan: built([p(-2, 4), p(2, 4)]) };

    expect(misfitOf(bed(0, 4), walled)).toBe("across a wall");
    expect(misfitOf(bed(0, 4.7), walled)).toBeNull();
    expect(misfitOf(bed(0, 4.62), walled)).toBe("across a wall");
  });

  it("keeps pieces apart, but lets a piece being moved stand where it was", () => {
    const furnished = {
      ...world,
      furniture: [{ id: "f1", kind: "bed", at: p(0, 5), rotation: 0 }] as const,
    };

    expect(misfitOf(bed(0.5, 5), furnished)).toBe("on another piece");
    expect(misfitOf(bed(0.8, 5), furnished)).toBeNull();
    expect(misfitOf({ ...bed(0.5, 5), id: "f1" }, furnished)).toBeNull();
  });
});
