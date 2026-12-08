import type { Vec2 } from "../geometry/vec2";

/**
 * The rectangle of ground a household may build on. Drawing is held inside it
 * and navigation treats it as the floor, so nothing is built or walked off the edge.
 */
export type Lot = {
  readonly minX: number;
  readonly minZ: number;
  readonly maxX: number;
  readonly maxZ: number;
};

/** The open garden in front of the cottage, clear of the hills, trees and pond. */
export const meadowLot: Lot = { minX: -4, minZ: 1, maxX: 4, maxZ: 9 };

const clamp = (value: number, min: number, max: number): number => {
  return Math.min(max, Math.max(min, value));
};

/** The nearest point on the lot, so a drag that strays off it keeps building along its edge. */
export const clampToLot = (lot: Lot, point: Vec2): Vec2 => {
  return { x: clamp(point.x, lot.minX, lot.maxX), z: clamp(point.z, lot.minZ, lot.maxZ) };
};
