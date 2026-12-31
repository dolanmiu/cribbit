import { useEffect, useMemo, useReducer, useRef } from "react";

import type { Block, HomePlan } from "@punktown/crib/ground";
import type { Paint, Shape } from "@punktown/models";

import type { HomeAction } from "./homeAction";
import type { HomeChange } from "./homeChange";
import { buildReducer } from "./tools/buildReducer";
import { type BuildPointerEvent, createBuildState } from "./tools/buildState";
import type { BuildTool } from "./tools/buildTools";
import { describeBuild, type Ghost, ghostOf, shownHome } from "./tools/buildView";
import { type BuildHistoryControls, useBuildHistory } from "./useBuildHistory";

/** Everything the scene and the HUD need from build mode, already derived. */
export type BuildMode = Pick<BuildHistoryControls, "canUndo" | "canRedo" | "undo" | "redo"> & {
  readonly tool: BuildTool;
  /** What the next block is built as, and painted. */
  readonly shape: Shape;
  readonly paint: Paint;
  /** What's built, this player's own last strokes included even before they're stored. */
  readonly home: HomePlan;
  /** The same, with the stroke in hand already made. */
  readonly shown: HomePlan;
  /** Where a click would act. */
  readonly ghost: Ghost | null;
  readonly note: string;
  /** Null outside build mode, so the scene stops listening to the pointer. */
  readonly onPointer: ((event: BuildPointerEvent) => void) | null;
  readonly chooseTool: (tool: BuildTool) => void;
  readonly chooseShape: (shape: Shape) => void;
  readonly choosePaint: (paint: Paint) => void;
  /** Drops any stroke or hover, for Escape and for leaving build mode. */
  readonly cancel: () => void;
};

/** The stored plan build mode works on, and where its changes go. */
export type StoredHome = {
  readonly home: HomePlan;
  /**
   * Replays one stroke on the stored plan, which then comes back as `home`,
   * even when the stored plan turned it all down, and says what it changed.
   */
  readonly onEdit: (action: HomeAction) => Promise<HomeChange>;
  /** Makes a change to the stored plan wherever nobody has built since, for undo and redo; says whether any was made. */
  readonly onRestore: (change: HomeChange) => Promise<boolean>;
};

/**
 * Owns build mode: the tool and the stroke in hand, which only matter while
 * `active`, over the stored plan, which outlives the mode. A stroke shows as
 * it's drawn and is sent on when it's done; whatever the stored plan then says
 * (with other players' building too) replaces it. The scene and the HUD both
 * read what this derives, so they can never disagree about what a click would do.
 */
export const useBuildMode = (
  active: boolean,
  stored: StoredHome,
  /** The ground and the floors with furniture on. */
  furnished: readonly Block[],
): BuildMode => {
  const [state, dispatch] = useReducer(buildReducer, null, () =>
    createBuildState(stored.home, furnished),
  );
  const latest = useRef(stored);

  useEffect(() => {
    latest.current = stored;
  });

  useEffect(() => {
    dispatch({ type: "homeChanged", home: stored.home });
  }, [stored.home]);
  useEffect(() => {
    dispatch({ type: "furnishedChanged", furnished });
  }, [furnished]);

  const history = useBuildHistory({
    restore: (change) => latest.current.onRestore(change),
    show: (home) => dispatch({ type: "homeChanged", home }),
    stored: () => latest.current.home,
  });
  const { record, dismiss } = history;

  // Each stroke is sent once, when it's made. If it never reaches the stored
  // plan, nothing will come back, so the plan as last stored is put back.
  useEffect(() => {
    if (state.edit !== null) {
      latest.current
        .onEdit(state.edit.action)
        .then(record)
        .catch(() => dispatch({ type: "homeChanged", home: latest.current.home }));
    }
  }, [state.edit, record]);

  const isStroking = state.cursor.kind === "stroke";

  // On the window, so letting go over the tray still ends a stroke begun on the meadow.
  useEffect(() => {
    if (!isStroking) {
      return;
    }

    const onUp = () => dispatch({ type: "pointerUp" });
    const onCancel = () => dispatch({ type: "cancel" });

    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);

    return () => {
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
    };
  }, [isStroking]);

  const shown = useMemo(() => shownHome(state), [state]);
  const ghost = useMemo(() => (active ? ghostOf(state) : null), [state, active]);
  const commands = useMemo(
    () => ({
      chooseTool: (tool: BuildTool) => {
        dismiss();
        dispatch({ type: "chooseTool", tool });
      },
      chooseShape: (shape: Shape) => dispatch({ type: "chooseShape", shape }),
      choosePaint: (paint: Paint) => dispatch({ type: "choosePaint", paint }),
      cancel: () => dispatch({ type: "cancel" }),
    }),
    [dismiss],
  );
  // Undoing drops any stroke in hand first, which was drawn over the plan being taken back.
  const stepBack = (step: () => void) => () => {
    dispatch({ type: "cancel" });
    step();
  };

  return {
    ...commands,
    tool: state.tool,
    shape: state.shape,
    paint: state.paint,
    home: state.home,
    shown,
    ghost,
    note: history.notice ?? (active ? describeBuild(state) : ""),
    canUndo: history.canUndo,
    canRedo: history.canRedo,
    undo: stepBack(history.undo),
    redo: stepBack(history.redo),
    onPointer: active ? dispatch : null,
  };
};
