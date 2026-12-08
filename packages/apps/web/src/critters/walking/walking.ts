import { directionAlong, pathLength, pointAlong } from "../../building/geometry/polyline";
import type { Vec2 } from "../../building/geometry/vec2";
import type { CritterPlace } from "../places/critterPlaces";

/** How fast a critter walks, in meadow units a second: an unhurried amble. */
export const walkSpeed = 1.6;

/** How far a critter goes in one hop, and how high it lifts. */
const hopLength = 0.42;
const hopHeight = 0.12;

/** How fast a critter turns to face somewhere new, in radians a second. */
const turnSpeed = 9;

/** Where a walking critter is, and which way it faces. */
export type Stride = {
  readonly at: Vec2;
  /** Its turn about the vertical, from facing +z, to face the way it's going. */
  readonly facing: number;
  /** How high it is off the ground mid-hop. */
  readonly lift: number;
  readonly arrived: boolean;
};

/** The turn about the vertical that faces a figure modelled facing +z along `direction`. */
export function facingAlong(direction: Vec2): number {
  return Math.atan2(direction.x, direction.z);
}

/**
 * Where a critter walking `path` is after `seconds`, hopping as it goes. It
 * lands from its last hop on arrival, so it never stops in mid-air. A path of
 * one point is a critter already there.
 */
export function strideAt(path: readonly Vec2[], seconds: number): Stride {
  const length = pathLength(path);

  if (length === 0) {
    return { at: path[path.length - 1], facing: 0, lift: 0, arrived: true };
  }

  const gone = Math.min(length, Math.max(0, seconds) * walkSpeed);
  const arrived = gone >= length;

  return {
    at: pointAlong(path, gone),
    facing: facingAlong(directionAlong(path, gone)),
    lift: arrived ? 0 : Math.abs(Math.sin((gone / hopLength) * Math.PI)) * hopHeight,
    arrived,
  };
}

/**
 * Turns from `current` towards `target` by at most what `seconds` allows,
 * the short way round, so a critter swings to face somewhere new rather than
 * snapping or spinning the long way.
 */
export function turnToward(current: number, target: number, seconds: number): number {
  const gap = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  const most = turnSpeed * Math.max(0, seconds);

  return current + Math.max(-most, Math.min(most, gap));
}

/** How long a waiting critter takes between hops to catch your eye. */
const beckonEvery = 1.8;

/**
 * How high a critter that has arrived bobs at `seconds`, which says what it
 * is doing at a glance: a quick patter at its desk, a hop now and then while
 * it waits on you, and stillness while it rests.
 */
export function idleLift(place: CritterPlace, seconds: number): number {
  if (place === "desk") {
    return Math.abs(Math.sin(seconds * 9)) * 0.025;
  }

  if (place === "you") {
    const phase = (seconds % beckonEvery) / 0.4;

    return phase < 1 ? Math.sin(phase * Math.PI) * 0.22 : 0;
  }

  return 0;
}
