import type { Vec2 } from "../geometry/vec2";
import type { Fixture } from "./fixtures";

/** A rectangle of ground, square to the meadow. */
export type Area = {
  readonly minX: number;
  readonly minZ: number;
  readonly maxX: number;
  readonly maxZ: number;
};

/**
 * The rectangle of ground a household may build on, and what on it the
 * meadow keeps for itself. Drawing is held inside it, walls stop at its
 * fixtures and furniture keeps off them, so nothing is built off the edge or
 * through the pond.
 */
export type Lot = Area & {
  readonly fixtures: readonly Fixture[];
};

const clamp = (value: number, min: number, max: number): number => {
  return Math.min(max, Math.max(min, value));
};

/** The nearest point on the lot, so a drag that strays off it keeps building along its edge. */
export const clampToLot = (area: Area, point: Vec2): Vec2 => {
  return { x: clamp(point.x, area.minX, area.maxX), z: clamp(point.z, area.minZ, area.maxZ) };
};
