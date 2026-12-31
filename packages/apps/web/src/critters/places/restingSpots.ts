import {
  clampToLot,
  type FurnishedHome,
  householdScale,
  isTaken,
  meadowLot,
  type Vec2,
} from "@punktown/crib/ground";

import { phaseOf } from "../phaseOf";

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

/** How far along it looks each lap. */
const lapStep = 0.5 * householdScale;

/** How many laps further along a crowded critter looks for open ground before it gives up. */
const lapsToTry = 8;

/**
 * The spot the critter in `slot` of `household` rests in on wandering round
 * `round`, out of `resting`, the open ground the crib has for it, that no
 * furniture covers. Each critter wanders between spots of its own, every
 * `household`th one, so two never sit in the same place however they wander.
 * A household too big for the lawn sits a little further along each lap, and
 * further again where a piece of furniture stands.
 */
export const restingSpot = (
  resting: readonly Vec2[],
  home: FurnishedHome,
  slot: number,
  household: number,
  round: number,
): Vec2 => {
  const open = resting.filter((spot) => !isTaken(home, spot));
  const spots = open.length > 0 ? open : resting;
  const ownSpots = Math.max(1, Math.floor(spots.length / household));
  const index = (slot % spots.length) + (round % ownSpots) * household;
  const spot = spots[index % spots.length];
  const firstLap = Math.floor(slot / spots.length);
  const lapped = (lap: number) =>
    clampToLot(meadowLot, { x: spot.x + lap * lapStep, z: spot.z + lap * lapStep });
  const lap =
    Array.from({ length: lapsToTry }, (_, step) => firstLap + step).find(
      (tried) => !isTaken(home, lapped(tried)),
    ) ?? firstLap;

  return lapped(lap);
};
