import { describe, expect, it } from "vitest";

import { footprintOf, groundSize, meadowGrid, quarterTurn } from "@cribbit/crib/ground";
import { island, nearPlots, townWith } from "@cribbit/crib/testing/sampleTown";

import { built, p } from "../building/planFixtures.test-utils";
import { type FurnitureWorld, misfitOf } from "./furnitureFit";

const world: FurnitureWorld = { home: island, furniture: [] };
const bed = (x: number, z: number, rotation = 0) =>
  ({ id: null, kind: "bed", at: p(x, z), rotation }) as const;

describe("footprints", () => {
  it("lies a piece across when it's turned a quarter, and back when turned again", () => {
    expect(groundSize("bed", 0)).toEqual({ width: 0.48, depth: 0.72 });
    expect(groundSize("bed", quarterTurn)).toEqual({ width: 0.72, depth: 0.48 });
    expect(groundSize("bed", 2 * quarterTurn)).toEqual({ width: 0.48, depth: 0.72 });
    expect(footprintOf(bed(0, 5, quarterTurn))).toEqual({
      minX: -0.36,
      maxX: 0.36,
      minZ: 4.76,
      maxZ: 5.24,
    });
  });
});

describe("misfitOf", () => {
  it("lets a piece stand anywhere on land, whatever the household's own things do about it", () => {
    expect(misfitOf(bed(0, 5), world)).toBeNull();
    expect(misfitOf(bed(-13.5, 9.3), world)).toBeNull();
    expect(misfitOf(bed(12, -9.3), world)).toBeNull();
  });

  it("keeps every piece on the meadow, however it's turned", () => {
    expect(misfitOf(bed(-13.8, 0), world)).toBe("off the land");
    expect(misfitOf(bed(13.7, 0), world)).toBeNull();
    expect(misfitOf(bed(13.7, 0, quarterTurn), world)).toBe("off the land");
  });

  it("needs land or a pier under the whole of a piece, and never the sea", () => {
    const [middle, next, ...sea] = nearPlots;
    const { x, z } = meadowGrid.plots[middle].middle;
    const on = (land: readonly number[], paths: readonly number[] = []) => ({
      ...world,
      home: { ...island, town: townWith({}, paths, land) },
    });

    expect(misfitOf({ ...bed(x, z), kind: "rug" }, on([]))).toBe("off the land");
    expect(misfitOf({ ...bed(x, z), kind: "potted-plant" }, on([middle]))).toBeNull();
    expect(misfitOf({ ...bed(x, z), kind: "potted-plant" }, on([], [middle]))).toBeNull();
    // Part of it would hang out over the water.
    expect(misfitOf({ ...bed(x + 0.7, z), kind: "rug" }, on([middle]))).toBe("off the land");
    expect(misfitOf(bed(x, z), on([middle, next, ...sea.slice(0, 20)]))).toBeNull();
  });

  it("keeps a piece out of walls, and close enough to sit against one", () => {
    const walled = { ...world, home: { ...island, drawn: built([p(-2, 4), p(2, 4)]) } };

    expect(misfitOf(bed(0, 4), walled)).toBe("across a wall");
    expect(misfitOf(bed(0, 4.46), walled)).toBeNull();
    expect(misfitOf(bed(0, 4.38), walled)).toBe("across a wall");
  });

  it("keeps a piece out of a house's walls, but lets it stand inside", () => {
    const rooms = nearPlots.slice(0, 7);
    const { x, z } = meadowGrid.plots[rooms[0]].middle;
    const housed = {
      ...world,
      home: {
        ...island,
        town: townWith(Object.fromEntries(rooms.map((plot) => [plot, 1]))),
      },
    };
    const across = Array.from({ length: 40 }, (_, step) =>
      misfitOf({ ...bed(x + step * 0.1, z), kind: "potted-plant" }, housed),
    );

    expect(across[0]).toBeNull();
    expect(across).toContain("across a wall");
    expect(across[across.length - 1]).toBeNull();
  });

  it("keeps pieces apart, but lets a piece being moved stand where it was", () => {
    const furnished = {
      ...world,
      furniture: [{ id: "f1", kind: "bed", at: p(0, 5), rotation: 0 }] as const,
    };

    expect(misfitOf(bed(0.4, 5), furnished)).toBe("on another piece");
    expect(misfitOf(bed(0.48, 5), furnished)).toBeNull();
    expect(misfitOf({ ...bed(0.4, 5), id: "f1" }, furnished)).toBeNull();
  });
});
