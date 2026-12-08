import type { Vec2 } from "../geometry/vec2";
import type { Lot } from "../lot/lot";
import { type BuildPlan, emptyPlan, type OpeningId, type WallId } from "../plan/buildPlan";
import type { BuildAction } from "../plan/buildPlanReducer";
import type { BuildTool } from "./buildTools";

/**
 * Where the pointer is, in plan terms: the ground point under it and the wall it
 * is over, if any. The scene reports this and build mode decides what it means.
 */
export type PlanPointer = {
  readonly at: Vec2;
  readonly wall: WallId | null;
  readonly shiftKey: boolean;
};

/**
 * What the pointer is doing in build mode. Only one of these can be true at once,
 * which is why it is a union rather than a set of flags.
 */
export type BuildCursor =
  | { readonly kind: "idle" }
  | { readonly kind: "hover"; readonly pointer: PlanPointer }
  /** Tracing a wall: every point the drag has passed through so far. */
  | { readonly kind: "stroke"; readonly points: readonly Vec2[]; readonly straight: boolean }
  /** Sliding a fitting along its wall. */
  | { readonly kind: "slide"; readonly opening: OpeningId; readonly at: Vec2 }
  /** Sweeping walls away; `origin` is the wall the sweep began on. */
  | {
      readonly kind: "erase";
      readonly origin: WallId;
      readonly walls: readonly WallId[];
      readonly openings: readonly OpeningId[];
    };

/**
 * The last change build mode made to the plan, numbered so each one is sent to
 * the stored plan exactly once even when two in a row are alike.
 */
export type BuildEdit = {
  readonly serial: number;
  readonly action: BuildAction;
};

export type BuildModeState = {
  readonly lot: Lot;
  readonly tool: BuildTool;
  readonly cursor: BuildCursor;
  readonly plan: BuildPlan;
  readonly edit: BuildEdit | null;
};

/**
 * Everything that can happen in build mode, phrased as what the visitor did rather
 * than what should change, so the scene stays a thin event source.
 */
export type BuildModeEvent =
  | { readonly type: "selectTool"; readonly tool: BuildTool }
  | { readonly type: "pointerMove"; readonly pointer: PlanPointer }
  | { readonly type: "pointerDown"; readonly pointer: PlanPointer }
  | { readonly type: "pointerUp" }
  | { readonly type: "pointerLeave" }
  | { readonly type: "cancel" }
  /** The stored plan changed, by this player's hand or another's. */
  | { readonly type: "planChanged"; readonly plan: BuildPlan };

/** Events the ground and standing walls report. */
export type PlanPointerEvent = Extract<
  BuildModeEvent,
  { type: "pointerMove" | "pointerDown" | "pointerUp" | "pointerLeave" }
>;

export const idleCursor: BuildCursor = { kind: "idle" };

export const createBuildModeState = (lot: Lot, plan: BuildPlan = emptyPlan): BuildModeState => {
  return { lot, tool: "wall", cursor: idleCursor, plan, edit: null };
};
