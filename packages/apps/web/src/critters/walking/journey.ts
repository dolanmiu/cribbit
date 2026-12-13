import { pathLength } from "../../building/geometry/polyline";
import type { Vec2 } from "../../building/geometry/vec2";
import { findPath } from "../../building/navigation/findPath";
import type { NavBlocker } from "../../building/navigation/navBlockers";
import { meadowGrounds } from "./meadowGrounds";
import type { Pose } from "./poses";
import { strideAt, walkSpeed } from "./walking";

/** Somewhere a critter goes, which way it faces there, how long it stays and what it does. */
export type Target = {
  readonly spot: Vec2;
  readonly facing: number;
  /** Seconds it stays before going on; the last target of a journey it stays at for good. */
  readonly linger: number;
  readonly pose: Pose;
};

/** One leg of a journey: the way to a target, round whatever is in the way. */
type Leg = {
  readonly path: readonly Vec2[];
  readonly target: Target;
};

/** A critter's journey through its targets, and when it set off by its own clock. */
export type Journey = {
  readonly legs: readonly Leg[];
  readonly setOff: number;
};

/** Where a critter is on its journey. */
export type JourneyPoint = {
  readonly at: Vec2;
  /** Which way it faces: along its way while walking, or as its target asks once there. */
  readonly facing: number;
  /** How high it is off the ground mid-hop. */
  readonly lift: number;
  /** The leg it is walking, or has finished and is lingering at the end of. */
  readonly leg: number;
  /** Seconds since it reached the end of its leg, or `null` while it is still walking. */
  readonly since: number | null;
};

/** Standing at `target` already, as a critter is when the meadow opens. */
export const standingAt = (target: Target, setOff = 0): Journey => {
  return { legs: [{ path: [target.spot], target }], setOff };
};

/**
 * The way from `from` through each target in turn, round `blockers`. A target
 * walled off with no door is walked to straight, rather than skipped.
 */
export const planJourney = (
  blockers: readonly NavBlocker[],
  from: Vec2,
  targets: readonly Target[],
  setOff: number,
): Journey => {
  const starts = [from, ...targets.map(({ spot }) => spot)];
  const legs = targets.map((target, index) => ({
    path: findPath(blockers, meadowGrounds, starts[index], target.spot) ?? [
      starts[index],
      target.spot,
    ],
    target,
  }));

  return { legs, setOff };
};

/**
 * Where a critter is `seconds` into a journey: walking a leg at its usual
 * pace, or lingering at the end of one before going on. Once past the last
 * leg it stays there.
 */
export const journeyAt = (journey: Journey, seconds: number): JourneyPoint => {
  let left = Math.max(0, seconds);

  for (const [index, { path, target }] of journey.legs.entries()) {
    const walking = pathLength(path) / walkSpeed;
    const isLast = index === journey.legs.length - 1;

    if (left < walking) {
      const stride = strideAt(path, left);

      return {
        at: stride.at,
        facing: stride.facing,
        lift: stride.lift,
        leg: index,
        since: null,
      };
    }

    if (isLast || left < walking + target.linger) {
      return {
        at: target.spot,
        facing: target.facing,
        lift: 0,
        leg: index,
        since: left - walking,
      };
    }

    left -= walking + target.linger;
  }

  throw new Error("A journey has at least one leg");
};

/**
 * The targets a critter still has to reach on its way to the last, if it
 * turns somewhere else at `point`: the one it is walking to, and those after
 * it. One it is lingering at it has already reached.
 */
export const targetsAhead = (journey: Journey, point: JourneyPoint): Target[] => {
  const ahead = journey.legs.slice(point.since === null ? point.leg : point.leg + 1, -1);

  return ahead.map(({ target }) => target);
};

/**
 * Where a critter was finally going, if it hasn't got there by `point`, so
 * one turned elsewhere can still call there on the way, `linger` seconds.
 * A critter making a meal does: the meadow's clock moves it on from the
 * fridge to the counter in a few seconds, sooner than it may walk to the
 * fridge, and it shouldn't skip the fridge.
 */
export const endNotReached = (journey: Journey, point: JourneyPoint, linger: number): Target[] => {
  const last = journey.legs.length - 1;

  return point.leg === last && point.since !== null
    ? []
    : [{ ...journey.legs[last].target, linger }];
};
