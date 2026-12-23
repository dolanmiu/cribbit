import {
  clampToLot,
  type FurnishedHome,
  isTaken,
  meadowLot,
  type Vec2,
} from "@cribbit/crib/ground";

import { phaseOf } from "../phaseOf";

/**
 * Sunny spots on the lawn between the garden and the hills, where a critter
 * with nothing to do sits, in view behind anyone waiting on you.
 */
const restingSpots: readonly Vec2[] = [
  { x: 0.4, z: 4.4 },
  { x: -1.4, z: 3.6 },
  { x: -2.8, z: 2.4 },
  { x: -0.6, z: 5.4 },
  { x: 1.6, z: 3 },
  { x: -3.2, z: 4.6 },
  { x: -2, z: 5.8 },
  { x: -3.4, z: 6.6 },
  { x: -3.8, z: 1.4 },
  { x: 2.6, z: 1.4 },
  { x: -0.3, z: 2.9 },
  { x: -4, z: 5.6 },
];

/** How long a resting critter sits in one spot before it ambles to another, in seconds. */
export const wanderEvery = 30;

/**
 * Which round of wandering a critter is on at `nowMs`. Each critter starts
 * its rounds at its own moment, from its id, so the household doesn't all get
 * up at once; everyone reads the same real clock, so everyone sees the same.
 */
export const wanderRound = (id: string, nowMs: number): number => {
  return Math.floor((nowMs / 1000 + phaseOf(id, wanderEvery)) / wanderEvery);
};

/** How many laps further along a crowded critter looks for open ground before it gives up. */
const lapsToTry = 8;

/**
 * The spot the critter in `slot` of `household` rests in on wandering round
 * `round`, out of the resting spots no furniture covers in `home`. Each
 * critter wanders between spots of its own, every `household`th one, so two
 * never sit in the same place however they wander. A household too big for
 * the lawn sits a little further along each lap, and further again where a
 * piece of furniture stands.
 */
export const restingSpot = (
  home: FurnishedHome,
  slot: number,
  household: number,
  round: number,
): Vec2 => {
  const open = restingSpots.filter((spot) => !isTaken(home, spot));
  const spots = open.length > 0 ? open : restingSpots;
  const ownSpots = Math.max(1, Math.floor(spots.length / household));
  const index = (slot % spots.length) + (round % ownSpots) * household;
  const spot = spots[index % spots.length];
  const firstLap = Math.floor(slot / spots.length);
  const lapped = (lap: number) =>
    clampToLot(meadowLot, { x: spot.x + lap * 0.5, z: spot.z + lap * 0.5 });
  const lap =
    Array.from({ length: lapsToTry }, (_, step) => firstLap + step).find(
      (tried) => !isTaken(home, lapped(tried)),
    ) ?? firstLap;

  return lapped(lap);
};
