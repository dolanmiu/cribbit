import { add, distance, perpendicular, scale, type Vec2 } from "../geometry/vec2";
import type { PlotId } from "../town/grid/townGrid";
import { onStorey, type Spot } from "../town/storeys";

/**
 * One flight of stairs, from a floor to the one above. It's steep, as a ship's
 * are, since it has to fit in one plot and leave room for furniture. In a round
 * tower it winds up round the wall.
 */
export type Flight = {
  readonly plot: PlotId;
  /** The storey it goes up from. */
  readonly storey: number;
  /** Where a critter stands to start up it. */
  readonly foot: Vec2;
  /** Which way it sets off from its foot, as a unit vector. */
  readonly along: Vec2;
  /** How far it goes over the floor from its foot to its head, round any bend. */
  readonly run: number;
  /** Which hand the room is on, going up: 1 for the way `perpendicular` turns, or -1. */
  readonly hand: 1 | -1;
  /** The middle of the tower it winds round, or `null` where it goes straight up. */
  readonly round: Vec2 | null;
};

/** How wide the steps are: about as wide as the widest critter. */
export const flightWidth = 0.4;

/** How many steps there are to a flight, the last of them level with the floor above. */
export const flightSteps = 7;

/** How far up a flight, as a share of it, the floor above has to be open for whoever's climbing. */
export const wellFrom = 0.3;

/** How far apart the places a winding flight is walked by are, at most. */
const bend = 0.16;

/**
 * The place `gone` along a flight from its foot, and `aside` from the middle of
 * its steps towards the room. Either can go past the steps themselves.
 */
export const onFlight = ({ foot, along, hand, round }: Flight, gone: number, aside = 0): Vec2 => {
  if (round === null) {
    return add(add(foot, scale(along, gone)), scale(perpendicular(along), hand * aside));
  }

  const radius = distance(foot, round);
  const angle = Math.atan2(foot.z - round.z, foot.x - round.x) + (hand * gone) / radius;

  return {
    x: round.x + Math.cos(angle) * (radius - aside),
    z: round.z + Math.sin(angle) * (radius - aside),
  };
};

/**
 * The shares of a flight to go by from one share of it to another, 0 being its
 * foot and 1 its head: close enough together to follow its bend.
 */
export const sharesOf = ({ run, round }: Flight, from: number, to: number): number[] => {
  const pieces = round === null ? 1 : Math.max(1, Math.ceil((Math.abs(to - from) * run) / bend));

  // Ending at exactly `to`, or rounding could leave somebody a hair short of the floor.
  return Array.from({ length: pieces + 1 }, (_, piece) =>
    piece === pieces ? to : from + ((to - from) * piece) / pieces,
  );
};

/**
 * The way over a flight from one share of it to another, so a critter turned
 * round part of the way up can go back down.
 */
export const wayOver = (flight: Flight, from: number, to: number): Spot[] => {
  return sharesOf(flight, from, to).map((share) =>
    onStorey(onFlight(flight, share * flight.run), flight.storey + share),
  );
};
