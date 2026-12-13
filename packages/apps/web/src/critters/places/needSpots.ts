import type { NeedKind } from "@cribbit/crib";

import type { Vec2 } from "../../building/geometry/vec2";
import type { Pose } from "../walking/poses";

/** Where one critter seeing to a need goes, and which way it faces there. */
export type NeedSeat = { readonly at: Vec2; readonly facing: number };

/** Somewhere critters see to one need: the seats they take, and what they do there. */
export type NeedSpot = {
  /** Taken in turn by the critters seeing to the need at once. */
  readonly seats: readonly NeedSeat[];
  readonly pose: Pose;
  /** What critters walk round to get there, if anything: a table, say, but not a mat they sit on. */
  readonly blocks: { readonly at: Vec2; readonly width: number; readonly depth: number } | null;
};

/** Facing the camera, which looks across the meadow from the front right. */
const towardYou = Math.PI / 4;

/** The bench critters gather in front of for a chat, and the flower bed the butterflies visit. */
export const chatBench = { at: { x: -4.78, z: 1.7 }, length: 1.1 } as const;
export const flowerBed = { x: -4.6, z: 3.7 } as const;

/**
 * Where critters go on a break, one place for each need, around the edge of
 * the garden, each kept by the meadow for itself (`meadowFixtures`), so
 * nothing the household builds runs through it: a picnic table at the back corner for a
 * snack, nap mats and cushions in the cosy corner below the hill, the flower
 * bed's butterflies, a bench for a chat, and the edge of the pond for a
 * splash.
 */
export const needSpots: Readonly<Record<NeedKind, NeedSpot>> = {
  hunger: {
    seats: [-1, -0.6, -0.2].map((z) => ({ at: { x: -3.55, z }, facing: -Math.PI / 2 })),
    pose: "snack",
    blocks: { at: { x: -4.4, z: -0.6 }, width: 0.7, depth: 0.5 },
  },
  energy: {
    seats: [
      { at: { x: 5.6, z: 7 }, facing: towardYou },
      { at: { x: 6.4, z: 7.3 }, facing: towardYou },
      { at: { x: 5.9, z: 7.9 }, facing: towardYou },
    ],
    pose: "nap",
    blocks: null,
  },
  fun: {
    seats: [
      { at: { x: -4.6, z: 3 }, facing: Math.PI / 2 },
      { at: { x: -4.4, z: 4.4 }, facing: Math.PI },
      { at: { x: -4.8, z: 3.7 }, facing: 0 },
    ],
    pose: "play",
    blocks: null,
  },
  social: {
    seats: [
      { at: { x: -4.35, z: 1.4 }, facing: Math.PI / 2 },
      { at: { x: -4.35, z: 2 }, facing: Math.PI / 2 },
      { at: { x: -3.75, z: 1.7 }, facing: -Math.PI / 2 },
    ],
    pose: "chat",
    blocks: null,
  },
  hygiene: {
    seats: [2.1, 2.9, 3.7].map((x) => ({ at: { x, z: -3.4 }, facing: Math.PI })),
    pose: "splash",
    blocks: null,
  },
  comfort: {
    seats: [
      { at: { x: 4.5, z: 6.1 }, facing: towardYou },
      { at: { x: 5, z: 6.6 }, facing: towardYou },
      { at: { x: 4.3, z: 6.8 }, facing: towardYou },
    ],
    pose: "cosy",
    blocks: null,
  },
};

/**
 * Where critters swim in the pond for fun, wading in from the lawn's side,
 * where the bank is low (`pondBeach`).
 */
const swimSpots: readonly NeedSeat[] = [
  { at: { x: 2.8, z: -4.35 }, facing: Math.PI * 0.9 },
  { at: { x: 2.1, z: -4.7 }, facing: Math.PI * 0.7 },
  { at: { x: 3.5, z: -4.8 }, facing: -Math.PI * 0.75 },
];

/** Where the lawn slopes into the pond, the one place on its bank a critter can wade in. */
export const pondBeach = { at: { x: 2.8, z: -3.6 }, reach: 0.65 } as const;

/** The spot the `turn`th critter swimming in the pond at once takes, a crowd squeezing in further along. */
export const swimSeat = (turn: number): NeedSeat => {
  const seat = swimSpots[turn % swimSpots.length];
  const lap = Math.floor(turn / swimSpots.length) * 0.3;

  return { at: { x: seat.at.x + lap, z: seat.at.z - lap }, facing: seat.facing };
};

/**
 * The seat the `turn`th critter seeing to `need` at once takes. A crowd
 * bigger than the seats squeezes in a little further along.
 */
export const needSeat = (need: NeedKind, turn: number): NeedSeat => {
  const { seats } = needSpots[need];
  const seat = seats[turn % seats.length];
  const lap = Math.floor(turn / seats.length) * 0.35;

  return { at: { x: seat.at.x + lap, z: seat.at.z + lap }, facing: seat.facing };
};
