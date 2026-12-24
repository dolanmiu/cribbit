import { directionAlong, pathLength, pointAlong } from "../geometry/polyline";
import type { Vec2 } from "../geometry/vec2";

/**
 * How fast a critter walks, in meadow units a second. Its agent's tools wait
 * on it, so it trots along as briskly as something its size can without
 * looking rushed.
 */
export const walkSpeed = 1.3;

/** How far a critter goes in one hop, and how high it lifts. */
const hopLength = 0.32;
const hopHeight = 0.08;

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
export const facingAlong = (direction: Vec2): number => {
  return Math.atan2(direction.x, direction.z);
};

/**
 * Where a critter walking `path` is after `seconds`, hopping as it goes. It
 * lands from its last hop on arrival, so it never stops in mid-air. A path of
 * one point is a critter already there.
 */
export const strideAt = (path: readonly Vec2[], seconds: number): Stride => {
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
};

/**
 * Turns from `current` towards `target` by at most what `seconds` allows,
 * the short way round, so a critter swings to face somewhere new rather than
 * snapping or spinning the long way.
 */
export const turnToward = (current: number, target: number, seconds: number): number => {
  const gap = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  const most = turnSpeed * Math.max(0, seconds);

  return current + Math.max(-most, Math.min(most, gap));
};
