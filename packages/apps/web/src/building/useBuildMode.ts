import { useMemo, useReducer } from "react";

import type { GridPoint } from "./grid/gridPoint";
import type { Lot } from "./grid/lot";
import { buildModeReducer } from "./mode/buildModeReducer";
import {
  createBuildModeState,
  cursorMarker,
  type GroundEvent,
  type WallEvent,
} from "./mode/buildModeState";
import { describeBuildNote } from "./mode/buildNote";
import { type BuildTool, buildTools } from "./mode/buildTools";
import { pendingAction } from "./mode/pendingAction";
import { type PostView, viewPosts, viewWalls, type WallView } from "./mode/wallViews";
import type { BuildPlan } from "./plan/buildPlan";

/** Everything the scene and the HUD need from build mode, already derived. */
export type BuildMode = {
  readonly tool: BuildTool;
  readonly plan: BuildPlan;
  readonly walls: readonly WallView[];
  readonly posts: readonly PostView[];
  readonly marker: GridPoint | null;
  readonly note: string;
  /** Null outside build mode, so the ground stops listening to the pointer. */
  readonly onGroundEvent: ((event: GroundEvent) => void) | null;
  /** Null unless the tool acts on standing walls, so walls only catch the pointer when useful. */
  readonly onWallEvent: ((event: WallEvent) => void) | null;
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
  const action = useMemo(() => (active ? pendingAction(state) : null), [state, active]);
  const walls = useMemo(() => viewWalls(state.plan, action), [state.plan, action]);
  const posts = useMemo(() => viewPosts(walls), [walls]);
  const commands = useMemo(
    () => ({
      selectTool: (tool: BuildTool) => dispatch({ type: "selectTool", tool }),
      cancel: () => dispatch({ type: "cancel" }),
    }),
    [],
  );
  const targetsWalls = buildTools[state.tool].onWall !== null && state.cursor.kind !== "run";

  return {
    ...commands,
    tool: state.tool,
    plan: state.plan,
    walls,
    posts,
    marker: active ? cursorMarker(state.cursor) : null,
    note: describeBuildNote(state, action),
    onGroundEvent: active ? dispatch : null,
    onWallEvent: active && targetsWalls ? dispatch : null,
  };
}
