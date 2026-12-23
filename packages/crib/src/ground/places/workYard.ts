import type { Vec2 } from "../geometry/vec2";

/**
 * The work yard behind the garden, along its path to the pond. The meadow
 * keeps it for itself (`meadowFixtures`), so building never runs a wall
 * through a desk. Desks stand in rows across it, and a big household doubles
 * up beside them.
 */
const yard = {
  left: 0.6,
  front: -0.9,
  across: 1.3,
  deep: 1.5,
  perRow: 5,
  rows: 2,
  lap: 0.45,
};

/** How far in front of a critter its desk stands, along +z, which it faces. */
export const deskReach = 0.6;

/** The size of a desk's top, which is all the ground it takes up. */
export const deskSize = { width: 0.92, depth: 0.48 } as const;

/** Where the critter in `slot` stands at its own desk in the work yard. */
export const deskSpot = (slot: number): Vec2 => {
  const column = slot % yard.perRow;
  const row = Math.floor(slot / yard.perRow) % yard.rows;
  const lap = Math.floor(slot / (yard.perRow * yard.rows));

  return {
    x: yard.left + column * yard.across + lap * yard.lap,
    z: yard.front - row * yard.deep,
  };
};

/**
 * The front of the garden, where the first critter waiting on someone stands,
 * with the rest in line about it.
 */
export const meetingPoint: Vec2 = { x: 3, z: 3.6 };

/** Somewhere in the yard a critter walks up to: where it stands, which way it faces, and what it takes up. */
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

/**
 * The noticeboard at the yard's far end, behind the garden, where the
 * household's queued tasks hang as cards. A critter starting a task walks
 * over and takes its card down before it settles at its desk.
 */
export const taskBoard: YardFitting = {
  at: { x: -1, z: -1.5 },
  facing: Math.PI / 2,
  size: { width: 0.1, depth: 0.9 },
  stand: { x: -0.45, z: -1.5 },
  standFacing: -Math.PI / 2,
  spread: { x: 0, z: 0.4 },
};

/**
 * The out-tray on its little table in front of the desks, by the garden
 * path, where a critter drops its finished work before it goes off to rest.
 * It's part of the work yard, so nobody builds over it.
 */
export const outTray: YardFitting = {
  at: { x: 4.6, z: 0.8 },
  facing: -Math.PI / 2,
  size: { width: 0.5, depth: 0.5 },
  stand: { x: 3.9, z: 0.8 },
  standFacing: Math.PI / 2,
  spread: { x: 0, z: 0.45 },
};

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
