import { useMemo, useReducer } from "react";

import type { Lot } from "./lot/lot";
import { buildModeReducer } from "./mode/buildModeReducer";
import { createBuildModeState, type PlanPointerEvent } from "./mode/buildModeState";
import { describeBuildNote } from "./mode/buildNote";
import type { BuildTool } from "./mode/buildTools";
import { cursorMarker } from "./mode/cursorMarker";
import { pendingAction } from "./mode/pendingAction";
import { type PlanView, viewPlan } from "./mode/planViews";
import { previewAction } from "./mode/previewAction";
import type { Anchor } from "./mode/snapping";
import type { BuildPlan } from "./plan/buildPlan";

/** Everything the scene and the HUD need from build mode, already derived. */
export type BuildMode = {
  readonly tool: BuildTool;
  readonly plan: BuildPlan;
  readonly view: PlanView;
  /** Where a wall being drawn would end, and whether it joins something there. */
  readonly marker: Anchor | null;
  readonly note: string;
  /** Null outside build mode, so the ground and walls stop listening to the pointer. */
  readonly onPointer: ((event: PlanPointerEvent) => void) | null;
  readonly selectTool: (tool: BuildTool) => void;
  /** Drops any drag or hover, for Escape and for leaving build mode. */
  readonly cancel: () => void;
};

/**
 * Owns build mode for a lot: the plan, which outlives the mode, and the tool and
 * cursor, which only matter while `active`. The scene and the HUD both read what
 * this derives, so they can never disagree about what a click would do.
 */
export function useBuildMode(lot: Lot, active: boolean): BuildMode {
  const [state, dispatch] = useReducer(buildModeReducer, lot, createBuildModeState);
  const built = useMemo(() => viewPlan(state.plan), [state.plan]);
  const action = useMemo(() => (active ? pendingAction(state) : null), [state, active]);
  const view = useMemo(() => previewAction(state.plan, built, action), [state.plan, built, action]);
  const commands = useMemo(
    () => ({
      selectTool: (tool: BuildTool) => dispatch({ type: "selectTool", tool }),
      cancel: () => dispatch({ type: "cancel" }),
    }),
    [],
  );

  return {
    ...commands,
    tool: state.tool,
    plan: state.plan,
    view,
    marker: active ? cursorMarker(state) : null,
    note: describeBuildNote(state, action),
    onPointer: active ? dispatch : null,
  };
}
