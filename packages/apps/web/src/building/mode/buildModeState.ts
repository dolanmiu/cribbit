import type { GridPoint, GroundPoint } from "../grid/gridPoint";
import type { Lot } from "../grid/lot";
import { type BuildPlan, emptyPlan } from "../plan/buildPlan";
import type { SegmentKey } from "../walls/wallSegment";
import type { BuildTool } from "./buildTools";

/**
 * What the pointer is doing in build mode. Only one of these can be true at once,
 * which is why it is a union rather than a set of flags.
 */
export type BuildCursor =
  | { readonly kind: "idle" }
  | { readonly kind: "corner"; readonly point: GridPoint }
  | { readonly kind: "run"; readonly start: GridPoint; readonly end: GridPoint }
  | { readonly kind: "wall"; readonly key: SegmentKey };

export type BuildModeState = {
  readonly lot: Lot;
  readonly tool: BuildTool;
  readonly cursor: BuildCursor;
  readonly plan: BuildPlan;
};

/**
 * Everything that can happen in build mode, phrased as what the visitor did rather
 * than what should change, so the scene stays a thin event source.
 */
export type BuildModeEvent =
  | { readonly type: "selectTool"; readonly tool: BuildTool }
  | { readonly type: "hoverGround"; readonly point: GroundPoint }
  | { readonly type: "pressGround"; readonly point: GroundPoint }
  | { readonly type: "releaseGround" }
  | { readonly type: "leaveGround" }
  | { readonly type: "hoverWall"; readonly key: SegmentKey }
  | { readonly type: "leaveWall"; readonly key: SegmentKey }
  | { readonly type: "clickWall"; readonly key: SegmentKey }
  | { readonly type: "cancel" };

/** Events the ground picker reports. */
export type GroundEvent = Extract<
  BuildModeEvent,
  { type: "hoverGround" | "pressGround" | "releaseGround" | "leaveGround" }
>;

/** Events a standing wall reports while a tool can act on it. */
export type WallEvent = Extract<BuildModeEvent, { type: "hoverWall" | "leaveWall" | "clickWall" }>;

export const idleCursor: BuildCursor = { kind: "idle" };

export function createBuildModeState(lot: Lot, plan: BuildPlan = emptyPlan): BuildModeState {
  return { lot, tool: "wall", cursor: idleCursor, plan };
}

/** The corner to mark on the grid, so the visitor sees where a run starts or ends. */
export function cursorMarker(cursor: BuildCursor): GridPoint | null {
  switch (cursor.kind) {
    case "corner":
      return cursor.point;
    case "run":
      return cursor.end;
    case "idle":
    case "wall":
      return null;
  }
}
