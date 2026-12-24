import type { Vec2 } from "../geometry/vec2";

/** A rectangle of ground, square to the meadow. */
export type Area = {
  readonly minX: number;
  readonly minZ: number;
  readonly maxX: number;
  readonly maxZ: number;
};

const clamp = (value: number, min: number, max: number): number => {
  return Math.min(max, Math.max(min, value));
};

/** The nearest point on the lot, so a drag that strays off it keeps building along its edge. */
export const clampToLot = (area: Area, point: Vec2): Vec2 => {
  return { x: clamp(point.x, area.minX, area.maxX), z: clamp(point.z, area.minZ, area.maxZ) };
};
