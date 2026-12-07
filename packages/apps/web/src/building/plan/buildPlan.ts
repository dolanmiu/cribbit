import type { OpeningKind } from "../openings/openingKind";
import { openingSpecs } from "../openings/openingKind";
import {
  crossingDiagonal,
  type SegmentKey,
  segmentKey,
  type WallSegment,
} from "../walls/wallSegment";

/**
 * Everything the household has built, as plain immutable data keyed by segment.
 * Keying by segment makes overlapping drags merge for free and lets a fitting
 * belong to exactly one tile of wall.
 */
export type BuildPlan = {
  readonly walls: Readonly<Record<SegmentKey, WallSegment>>;
  readonly openings: Readonly<Record<SegmentKey, OpeningKind>>;
};

export const emptyPlan: BuildPlan = { walls: {}, openings: {} };

export function hasWall(plan: BuildPlan, key: SegmentKey): boolean {
  return Object.hasOwn(plan.walls, key);
}

export function openingAt(plan: BuildPlan, key: SegmentKey): OpeningKind | null {
  return Object.hasOwn(plan.openings, key) ? plan.openings[key] : null;
}

/** A new diagonal may not pass through one already standing in the same tile. */
export function isBlocked(plan: BuildPlan, segment: WallSegment): boolean {
  const crossing = crossingDiagonal(segment);

  return crossing !== null && hasWall(plan, segmentKey(crossing));
}

/**
 * Whether a person can step across a tile edge or diagonal. Navigation asks this
 * for every move, so walls, doors and windows shape routes in one place.
 */
export function canWalkThrough(plan: BuildPlan, segment: WallSegment): boolean {
  const key = segmentKey(segment);
  const opening = openingAt(plan, key);

  return !hasWall(plan, key) || (opening !== null && openingSpecs[opening].passable);
}
