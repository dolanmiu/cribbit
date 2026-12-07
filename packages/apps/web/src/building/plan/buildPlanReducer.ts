import type { OpeningKind } from "../openings/openingKind";
import { type SegmentKey, segmentKey, type WallSegment } from "../walls/wallSegment";
import { type BuildPlan, hasWall, isBlocked } from "./buildPlan";

/**
 * Every change build mode can make to a plan. Tools describe their intent as one
 * of these, so previewing a change and committing it run through the same code.
 */
export type BuildAction =
  | { readonly type: "raiseWalls"; readonly segments: readonly WallSegment[] }
  | { readonly type: "removeWalls"; readonly keys: readonly SegmentKey[] }
  | { readonly type: "fitOpening"; readonly key: SegmentKey; readonly kind: OpeningKind }
  | { readonly type: "removeOpening"; readonly key: SegmentKey };

/**
 * Whether an action keeps the plan sound: no crossed diagonals, and no fitting
 * without a wall to hold it. Removals are always allowed because removing
 * something absent changes nothing.
 */
export function isActionAllowed(plan: BuildPlan, action: BuildAction): boolean {
  switch (action.type) {
    case "raiseWalls":
      return action.segments.every((segment) => !isBlocked(plan, segment));
    case "fitOpening":
      return hasWall(plan, action.key);
    case "removeWalls":
    case "removeOpening":
      return true;
  }
}

function without<T>(
  record: Readonly<Record<SegmentKey, T>>,
  keys: readonly SegmentKey[],
): Record<SegmentKey, T> {
  const removed = new Set(keys);

  return Object.fromEntries(Object.entries(record).filter(([key]) => !removed.has(key)));
}

/** Applies an action, leaving the plan untouched when the action is not allowed. */
export function buildPlanReducer(plan: BuildPlan, action: BuildAction): BuildPlan {
  if (!isActionAllowed(plan, action)) {
    return plan;
  }

  switch (action.type) {
    case "raiseWalls":
      return {
        ...plan,
        walls: {
          ...plan.walls,
          ...Object.fromEntries(action.segments.map((segment) => [segmentKey(segment), segment])),
        },
      };
    case "removeWalls":
      // A fitting cannot outlive the wall it was set into.
      return {
        walls: without(plan.walls, action.keys),
        openings: without(plan.openings, action.keys),
      };
    case "fitOpening":
      return { ...plan, openings: { ...plan.openings, [action.key]: action.kind } };
    case "removeOpening":
      return { ...plan, openings: without(plan.openings, [action.key]) };
  }
}
