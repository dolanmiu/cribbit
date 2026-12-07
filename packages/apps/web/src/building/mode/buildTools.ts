import { type BuildPlan, hasWall, openingAt } from "../plan/buildPlan";
import type { BuildAction } from "../plan/buildPlanReducer";
import { type SegmentKey, segmentKey, type WallSegment } from "../walls/wallSegment";

/** The tools in the build palette. */
export type BuildTool = "wall" | "door" | "window" | "remove";

/**
 * A tool is declared by what it does to the plan. A tool that draws runs listens
 * to the ground; a tool that acts on walls makes standing walls catch the pointer.
 */
type BuildToolSpec = {
  readonly label: string;
  readonly hint: string;
  readonly onRun: ((plan: BuildPlan, run: readonly WallSegment[]) => BuildAction) | null;
  readonly onWall: ((plan: BuildPlan, key: SegmentKey) => BuildAction) | null;
};

export const buildTools: Readonly<Record<BuildTool, BuildToolSpec>> = {
  wall: {
    label: "Wall",
    hint: "Drag between grid points to raise a wall",
    onRun: (_, segments) => ({ type: "raiseWalls", segments }),
    onWall: null,
  },
  door: {
    label: "Door",
    hint: "Click a wall to fit a door",
    onRun: null,
    onWall: (_, key) => ({ type: "fitOpening", key, kind: "door" }),
  },
  window: {
    label: "Window",
    hint: "Click a wall to fit a window",
    onRun: null,
    onWall: (_, key) => ({ type: "fitOpening", key, kind: "window" }),
  },
  remove: {
    label: "Remove",
    hint: "Click a wall or fitting to remove it, or drag along walls",
    onRun: (plan, segments) => ({
      type: "removeWalls",
      keys: segments.map(segmentKey).filter((key) => hasWall(plan, key)),
    }),
    // A fitting comes out first, so removing a door does not also knock down its wall.
    onWall: (plan, key) =>
      openingAt(plan, key) === null
        ? { type: "removeWalls", keys: [key] }
        : { type: "removeOpening", key },
  },
};

/** Palette order, matching how a house goes up: walls first, then what fills them. */
export const buildToolOrder: readonly BuildTool[] = ["wall", "door", "window", "remove"];
