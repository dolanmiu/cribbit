import type { GroundPoint } from "../grid/gridPoint";
import { snapToLot } from "../grid/lot";
import { buildPlanReducer } from "../plan/buildPlanReducer";
import { snapRunEnd } from "../walls/wallRun";
import type { SegmentKey } from "../walls/wallSegment";
import {
  type BuildCursor,
  type BuildModeEvent,
  type BuildModeState,
  idleCursor,
} from "./buildModeState";
import { buildTools } from "./buildTools";
import { pendingAction } from "./pendingAction";

/** Builds whatever the cursor is pointing at, then leaves the cursor where it was let go. */
function commit(state: BuildModeState, cursor: BuildCursor): BuildModeState {
  const action = pendingAction(state);
  const plan = action === null ? state.plan : buildPlanReducer(state.plan, action);

  return { ...state, plan, cursor };
}

function hoverGround(state: BuildModeState, point: GroundPoint): BuildCursor {
  const corner = snapToLot(state.lot, point);

  if (state.cursor.kind === "run") {
    return { ...state.cursor, end: snapRunEnd(state.cursor.start, corner, state.lot) };
  }

  return buildTools[state.tool].onRun === null ? idleCursor : { kind: "corner", point: corner };
}

function canTargetWall(state: BuildModeState): boolean {
  return buildTools[state.tool].onWall !== null && state.cursor.kind !== "run";
}

function isOverWall(cursor: BuildCursor, key: SegmentKey): boolean {
  return cursor.kind === "wall" && cursor.key === key;
}

/**
 * Keeps the same state while the pointer stays on one corner or wall, so moving
 * the mouse within a tile does not redraw the scene.
 */
function withCursor(state: BuildModeState, cursor: BuildCursor): BuildModeState {
  return JSON.stringify(state.cursor) === JSON.stringify(cursor) ? state : { ...state, cursor };
}

/**
 * The whole of build mode's interaction as one pure transition, so every gesture
 * can be tested without a canvas and replayed in order.
 */
export function buildModeReducer(state: BuildModeState, event: BuildModeEvent): BuildModeState {
  switch (event.type) {
    case "selectTool":
      return { ...state, tool: event.tool, cursor: idleCursor };
    case "hoverGround":
      return withCursor(state, hoverGround(state, event.point));
    case "pressGround": {
      const start = snapToLot(state.lot, event.point);

      return buildTools[state.tool].onRun === null
        ? state
        : withCursor(state, { kind: "run", start, end: start });
    }
    case "releaseGround":
      return state.cursor.kind === "run"
        ? commit(state, { kind: "corner", point: state.cursor.end })
        : state;
    case "leaveGround":
      // Only a resting corner belongs to the ground; a run survives the pointer leaving.
      return state.cursor.kind === "corner" ? withCursor(state, idleCursor) : state;
    case "hoverWall":
      return canTargetWall(state) ? withCursor(state, { kind: "wall", key: event.key }) : state;
    case "leaveWall":
      return isOverWall(state.cursor, event.key) ? withCursor(state, idleCursor) : state;
    case "clickWall": {
      const cursor: BuildCursor = { kind: "wall", key: event.key };

      return canTargetWall(state) ? commit({ ...state, cursor }, cursor) : state;
    }
    case "cancel":
      return withCursor(state, idleCursor);
  }
}
