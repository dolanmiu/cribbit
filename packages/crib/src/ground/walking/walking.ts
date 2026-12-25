import { distance, lerp, sub, type Vec2 } from "../geometry/vec2";
import { apart, onStorey, type Spot, storeyOf } from "../town/storeys";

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
  readonly at: Spot;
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

/** How far it is over `path`, up and down any stairs on it as well as along. */
export const wayLength = (path: readonly Spot[]): number => {
  return path.slice(1).reduce((sum, to, index) => sum + apart(path[index], to), 0);
};

/** Where somebody is who's `gone` so far over `path`, and which way that part of it goes. */
const placeAlong = (path: readonly Spot[], gone: number): { at: Spot; along: Vec2 } => {
  let left = gone;
  let along = { x: 0, z: 1 };

  for (const [index, to] of path.slice(1).entries()) {
    const from = path[index];
    const long = apart(from, to);

    along = distance(from, to) > 0 ? sub(to, from) : along;

    if (long > 0 && left < long) {
      const share = left / long;
      const storey = storeyOf(from) + (storeyOf(to) - storeyOf(from)) * share;

      return { at: onStorey(lerp(from, to, share), storey), along };
    }

    left -= long;
  }

  return { at: path[path.length - 1], along };
};

/**
 * Where a critter walking `path` is after `seconds`, hopping as it goes. It
 * lands from its last hop on arrival, so it never stops in mid-air. A path of
 * one point is a critter already there.
 */
export const strideAt = (path: readonly Spot[], seconds: number): Stride => {
  const length = wayLength(path);

  if (length === 0) {
    return { at: path[path.length - 1], facing: 0, lift: 0, arrived: true };
  }

  const gone = Math.min(length, Math.max(0, seconds) * walkSpeed);
  const arrived = gone >= length;
  const { at, along } = placeAlong(path, gone);

  return {
    at,
    facing: facingAlong(along),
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
