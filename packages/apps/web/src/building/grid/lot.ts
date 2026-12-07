import type { GridPoint, GroundPoint } from "./gridPoint";

/**
 * The rectangle of grid corners a household may build on. Tools clamp drags to it
 * and navigation treats it as the floor, so nothing is built or walked off the edge.
 * A tile is the unit square whose north-west corner shares its coordinates.
 */
export type Lot = {
  readonly minX: number;
  readonly minZ: number;
  readonly maxX: number;
  readonly maxZ: number;
};

/** The open garden in front of the cottage, clear of the hills, trees and pond. */
export const meadowLot: Lot = { minX: -4, minZ: 1, maxX: 4, maxZ: 9 };

/** Normalises `-0` so equal corners always compare and print the same way. */
function snap(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value))) || 0;
}

/** Turns a pointer on the ground into the nearest buildable corner. */
export function snapToLot(lot: Lot, point: GroundPoint): GridPoint {
  return { x: snap(point.x, lot.minX, lot.maxX), z: snap(point.z, lot.minZ, lot.maxZ) };
}

/** Whether a tile is part of the lot, so navigation knows where the floor ends. */
export function containsTile(lot: Lot, tile: GridPoint): boolean {
  return tile.x >= lot.minX && tile.x < lot.maxX && tile.z >= lot.minZ && tile.z < lot.maxZ;
}
