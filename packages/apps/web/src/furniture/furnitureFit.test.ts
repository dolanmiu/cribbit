import { describe, expect, it } from "vitest";

import { meadowLot } from "../building/lot/lot";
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
  it("lets a piece stand anywhere wholly on the lot", () => {
    expect(misfitOf(bed(0, 5), world)).toBeNull();
    expect(misfitOf(bed(-3.6, 1.6), world)).toBeNull();
  });

  it("keeps every piece on the lot, however it's turned", () => {
    expect(misfitOf(bed(0, 0.8), world)).toBe("off the lot");
    expect(misfitOf(bed(3.5, 5), world)).toBeNull();
    expect(misfitOf(bed(3.5, 5, quarterTurn), world)).toBe("off the lot");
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
