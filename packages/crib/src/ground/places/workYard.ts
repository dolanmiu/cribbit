import type { Vec2 } from "../geometry/vec2";
import { householdScale, toScale } from "../scale";

/** How far in front of a critter its desk stands, along +z, which it faces. */
export const deskReach = 0.6 * householdScale;

/** The size of a desk's top as it's modelled, which is all the ground it takes up. */
export const deskSize = { width: 0.92, depth: 0.48 } as const;

/** Somewhere a critter walks up to: where it stands, which way it faces, and what it takes up. */
export type YardFitting = {
  /** The middle of the fitting itself. */
  readonly at: Vec2;
  /** Its turn about the vertical, from facing +z. */
  readonly facing: number;
  /** The ground it covers along x and z, which critters walk round. */
  readonly size: { readonly width: number; readonly depth: number };
  /** Where a critter using it stands, and which way the critter faces. */
  readonly stand: Vec2;
  readonly standFacing: number;
  /** How far apart critters using it at once stand, and which way: along z for most. */
  readonly spread: Vec2;
};

/** A fitting as it's modelled, measured from the middle of its plot. */
type FittingLayout = Pick<YardFitting, "at" | "size" | "stand" | "spread">;

/** A fitting laid out to scale on the plot about `middle`. */
const fittingAt = (
  middle: Vec2,
  { at, size, stand, spread }: FittingLayout,
  facing: number,
): YardFitting => {
  const about = (offset: Vec2): Vec2 => {
    const { x, z } = toScale(offset);

    return { x: middle.x + x, z: middle.z + z };
  };

  return {
    at: about(at),
    facing,
    size: toScale(size),
    stand: about(stand),
    standFacing: -facing,
    spread: toScale(spread),
  };
};

/**
 * The noticeboard where the household's queued tasks hang as cards, on the
 * plot about `middle`. A critter starting a task walks over and takes its card
 * down before it settles at its desk.
 */
export const taskBoardAt = (middle: Vec2): YardFitting =>
  fittingAt(
    middle,
    {
      at: { x: -0.32, z: 0 },
      size: { width: 0.1, depth: 0.9 },
      stand: { x: 0.23, z: 0 },
      spread: { x: 0, z: 0.36 },
    },
    Math.PI / 2,
  );

/**
 * The out-tray on its little table, where a critter drops its finished work
 * before it goes off to rest.
 */
export const outTrayAt = (middle: Vec2): YardFitting =>
  fittingAt(
    middle,
    {
      at: { x: 0.35, z: 0 },
      size: { width: 0.5, depth: 0.5 },
      stand: { x: -0.33, z: 0 },
      spread: { x: 0, z: 0.4 },
    },
    -Math.PI / 2,
  );

/**
 * Where the critter in `slot` stands at a fitting: a few places side by side,
 * so critters using it at once stand together rather than on top of each other.
 */
export const standAt = (fitting: YardFitting, slot: number): Vec2 => {
  const step = (slot % 3) - 1;

  return {
    x: fitting.stand.x + step * fitting.spread.x,
    z: fitting.stand.z + step * fitting.spread.z,
  };
};
