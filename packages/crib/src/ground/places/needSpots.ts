import type { NeedKind } from "@punktown/models";

import type { Vec2 } from "../geometry/vec2";
import { householdScale, toScale } from "../scale";
import type { Pose } from "../walking/pose";

/** Where one critter seeing to a need goes, and which way it faces there. */
export type NeedSeat = { readonly at: Vec2; readonly facing: number };

/** The needs with a spot of their own ashore; critters wash in the sea. */
export type BreakKind = Exclude<NeedKind, "hygiene">;

/** Somewhere critters see to one need, on a plot of its own. */
export type NeedSpot = {
  /** The middle of what stands there: a table, a bench, a bed of flowers. */
  readonly at: Vec2;
  /** Taken in turn by the critters seeing to the need at once. */
  readonly seats: readonly NeedSeat[];
  /** The ground critters walk round to get there, if any: a table, say, but not a mat they sit on. */
  readonly blocks: { readonly at: Vec2; readonly width: number; readonly depth: number } | null;
};

/** What a critter does seeing to each need, wherever it does it. */
export const needPoses: Readonly<Record<NeedKind, Pose>> = {
  hunger: "snack",
  energy: "nap",
  fun: "play",
  social: "chat",
  hygiene: "splash",
  comfort: "cosy",
};

/** Facing the camera, which looks across the meadow from the front right. */
const towardYou = Math.PI / 4;

/** How long the bench critters gather in front of for a chat is, as it's modelled. */
export const benchLength = 1.1;

/** How big the top of the picnic table is, as it's modelled. */
export const picnicTableSize = { width: 0.5, depth: 0.7 } as const;

/**
 * What each break spot has about the middle of its plot, as it's modelled:
 * what stands where, and the seats round it.
 */
const layouts: Readonly<
  Record<
    BreakKind,
    {
      readonly at: Vec2;
      readonly seats: readonly NeedSeat[];
      readonly blocks: { readonly width: number; readonly depth: number } | null;
    }
  >
> = {
  hunger: {
    at: { x: -0.36, z: 0 },
    seats: [-0.38, 0, 0.38].map((z) => ({ at: { x: 0.34, z }, facing: -Math.PI / 2 })),
    blocks: picnicTableSize,
  },
  energy: {
    at: { x: 0, z: 0 },
    seats: [
      { at: { x: -0.35, z: -0.25 }, facing: towardYou },
      { at: { x: 0.36, z: -0.3 }, facing: towardYou },
      { at: { x: 0.05, z: 0.4 }, facing: towardYou },
    ],
    blocks: null,
  },
  fun: {
    at: { x: 0, z: 0 },
    seats: [
      { at: { x: 0, z: -0.45 }, facing: Math.PI / 2 },
      { at: { x: 0.35, z: 0.35 }, facing: Math.PI },
      { at: { x: -0.4, z: 0.15 }, facing: 0 },
    ],
    blocks: null,
  },
  social: {
    at: { x: -0.4, z: 0 },
    seats: [
      { at: { x: -0.02, z: -0.3 }, facing: Math.PI / 2 },
      { at: { x: -0.02, z: 0.32 }, facing: Math.PI / 2 },
      { at: { x: 0.45, z: 0 }, facing: -Math.PI / 2 },
    ],
    blocks: null,
  },
  comfort: {
    at: { x: 0, z: 0 },
    seats: [
      { at: { x: -0.36, z: -0.2 }, facing: towardYou },
      { at: { x: 0.3, z: -0.3 }, facing: towardYou },
      { at: { x: 0.05, z: 0.36 }, facing: towardYou },
    ],
    blocks: null,
  },
};

/**
 * Where critters go on a break for `need`, on the plot about `middle`: a
 * picnic table for a snack, nap mats, a bed of flowers with butterflies over
 * it, a bench for a chat, or a heap of cushions.
 */
export const needSpotAt = (need: BreakKind, middle: Vec2): NeedSpot => {
  const { at, seats, blocks } = layouts[need];
  const about = (offset: Vec2): Vec2 => {
    const { x, z } = toScale(offset);

    return { x: middle.x + x, z: middle.z + z };
  };

  return {
    at: about(at),
    seats: seats.map((seat) => ({ at: about(seat.at), facing: seat.facing })),
    blocks: blocks === null ? null : { at: about(at), ...toScale(blocks) },
  };
};

/** How far along a crowd bigger than the seats squeezes in, each time round them. */
const squeeze = 0.3 * householdScale;

/**
 * The seat the `turn`th critter at a spot at once takes. A crowd bigger than
 * the seats squeezes in a little further along.
 */
export const seatAt = ({ seats }: NeedSpot, turn: number): NeedSeat => {
  const seat = seats[turn % seats.length];
  const lap = Math.floor(turn / seats.length) * squeeze;

  return { at: { x: seat.at.x + lap, z: seat.at.z + lap }, facing: seat.facing };
};
