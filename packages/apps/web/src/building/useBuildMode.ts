import { useEffect, useMemo, useReducer, useRef } from "react";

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
import type { BuildAction } from "./plan/buildPlanReducer";
import type { PlanChange } from "./plan/planHistory";
import { type PlanHistoryControls, usePlanHistory } from "./usePlanHistory";

/** Everything the scene and the HUD need from build mode, already derived. */
export type BuildMode = Pick<PlanHistoryControls, "canUndo" | "canRedo" | "undo" | "redo"> & {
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

/** The stored plan build mode works on, and where its changes go. */
export type StoredPlan = {
  readonly plan: BuildPlan;
  /**
   * Replays one change on the stored plan, which then comes back as `plan`,
   * even when the stored plan turned the change down, and says what the plan
   * was before and after it, to undo.
   */
  readonly onEdit: (action: BuildAction) => Promise<PlanChange>;
  /** Puts `to` back in place of `from`, for undo and redo, only while the stored plan is still `from`. */
  readonly onRestore: (from: BuildPlan, to: BuildPlan) => Promise<boolean>;
};

/**
 * Owns build mode for a lot: the tool and cursor, which only matter while
 * `active`, over the stored plan, which outlives the mode. A change shows at
 * once and is sent on to the stored plan; whatever the stored plan then says
 * (with other players' changes too) replaces it. The scene and the HUD both
 * read what this derives, so they can never disagree about what a click would do.
 */
export const useBuildMode = (lot: Lot, active: boolean, stored: StoredPlan): BuildMode => {
  const [state, dispatch] = useReducer(buildModeReducer, null, () =>
    createBuildModeState(lot, stored.plan),
  );
  const latest = useRef(stored);

  useEffect(() => {
    latest.current = stored;
  });

  useEffect(() => {
    dispatch({ type: "planChanged", plan: stored.plan });
  }, [stored.plan]);

  const history = usePlanHistory({
    restore: (from, to) => latest.current.onRestore(from, to),
    show: (plan) => dispatch({ type: "planChanged", plan }),
    stored: () => latest.current.plan,
  });
  const { record } = history;

  // Each edit is sent once, when it is made. If it never reaches the stored
  // plan, nothing will come back, so the plan as last stored is put back.
  useEffect(() => {
    if (state.edit !== null) {
      latest.current
        .onEdit(state.edit.action)
        .then(record)
        .catch(() => dispatch({ type: "planChanged", plan: latest.current.plan }));
    }
  }, [state.edit, record]);
  const built = useMemo(() => viewPlan(state.plan), [state.plan]);
  const action = useMemo(() => (active ? pendingAction(state) : null), [state, active]);
  const view = useMemo(() => previewAction(state.plan, built, action), [state.plan, built, action]);
  const { dismiss } = history;
  const commands = useMemo(
    () => ({
      selectTool: (tool: BuildTool) => {
        dismiss();
        dispatch({ type: "selectTool", tool });
      },
      cancel: () => dispatch({ type: "cancel" }),
    }),
    [dismiss],
  );
  // Undoing drops any gesture in hand first, which was drawn over the plan being taken back.
  const stepBack = (step: () => void) => () => {
    dispatch({ type: "cancel" });
    step();
  };

  return {
    ...commands,
    tool: state.tool,
    plan: state.plan,
    view,
    marker: active ? cursorMarker(state) : null,
    note: history.notice ?? describeBuildNote(state, action),
    canUndo: history.canUndo,
    canRedo: history.canRedo,
    undo: stepBack(history.undo),
    redo: stepBack(history.redo),
    onPointer: active ? dispatch : null,
  };
};
