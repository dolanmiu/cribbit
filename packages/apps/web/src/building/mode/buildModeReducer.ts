import { distance } from "../geometry/vec2";
import { clampToLot } from "../lot/lot";
import { type BuildPlan, openingNear, type WallId } from "../plan/buildPlan";
import { buildPlanReducer, isActionAllowed } from "../plan/buildPlanReducer";
import {
  type BuildCursor,
  type BuildModeEvent,
  type BuildModeState,
  idleCursor,
  type PlanPointer,
} from "./buildModeState";
import { buildTools } from "./buildTools";
import { pendingAction } from "./pendingAction";

/** A stroke keeps a point only once the pointer has moved this far, so pauses add nothing. */
const strokeStep = 0.05;

/**
 * Builds what the cursor is doing, then puts the cursor where it should rest.
 * The change shows at once, and is recorded as the latest edit for the stored
 * plan to replay.
 */
const commit = (state: BuildModeState, cursor: BuildCursor): BuildModeState => {
  const action = pendingAction(state);
  const plan = action === null ? state.plan : buildPlanReducer(state.plan, action);

  if (action === null || plan === state.plan) {
    return { ...state, cursor };
  }

  return { ...state, plan, cursor, edit: { serial: (state.edit?.serial ?? 0) + 1, action } };
};

const withCursor = (state: BuildModeState, cursor: BuildCursor): BuildModeState => {
  return { ...state, cursor };
};

const pointerMove = (state: BuildModeState, pointer: PlanPointer): BuildModeState => {
  const { cursor } = state;

  switch (cursor.kind) {
    case "stroke": {
      const at = clampToLot(state.lot, pointer.at);
      const isStep = distance(at, cursor.points[cursor.points.length - 1]) >= strokeStep;
      const points = isStep ? [...cursor.points, at] : cursor.points;

      return isStep || cursor.straight !== pointer.shiftKey
        ? withCursor(state, { ...cursor, points, straight: pointer.shiftKey })
        : state;
    }
    case "slide":
      return withCursor(state, { ...cursor, at: pointer.at });
    case "erase": {
      const wall = pointer.wall;
      const isNew = wall !== null && wall !== cursor.origin && !cursor.walls.includes(wall);

      return isNew ? withCursor(state, { ...cursor, walls: [...cursor.walls, wall] }) : state;
    }
    case "idle":
    case "hover": {
      // Fittings and removal only care about walls; over bare ground they rest.
      const cares = buildTools[state.tool].gesture.kind === "draw" || pointer.wall !== null;

      if (cares) {
        return withCursor(state, { kind: "hover", pointer });
      }

      return cursor.kind === "idle" ? state : withCursor(state, idleCursor);
    }
  }
};

/** Pressing on a fitting picks it up; pressing elsewhere on a wall fits a new one, already in hand. */
const pressToFit = (
  state: BuildModeState,
  pointer: PlanPointer & { readonly wall: WallId },
): BuildModeState => {
  const held = openingNear(state.plan, pointer.wall, pointer.at);

  if (held !== null) {
    return withCursor(state, { kind: "slide", opening: held.id, at: pointer.at });
  }

  const hovering = withCursor(state, { kind: "hover", pointer });
  const action = pendingAction(hovering);

  return action?.type === "fitOpening" && isActionAllowed(state.plan, action)
    ? commit(hovering, { kind: "slide", opening: action.id, at: pointer.at })
    : hovering;
};

const pointerDown = (state: BuildModeState, pointer: PlanPointer): BuildModeState => {
  const { gesture } = buildTools[state.tool];
  const { wall } = pointer;

  if (gesture.kind === "draw") {
    const start = clampToLot(state.lot, pointer.at);

    return withCursor(state, { kind: "stroke", points: [start], straight: pointer.shiftKey });
  }

  if (wall === null || !Object.hasOwn(state.plan.walls, wall)) {
    return state;
  }

  if (gesture.kind === "fit") {
    return pressToFit(state, { ...pointer, wall });
  }

  const opening = openingNear(state.plan, wall, pointer.at);

  return withCursor(state, {
    kind: "erase",
    origin: wall,
    walls: opening === null ? [wall] : [],
    openings: opening === null ? [] : [opening.id],
  });
};

/** Letting go builds what was dragged out; a drawn wall leaves the marker where it ended. */
const pointerUp = (state: BuildModeState): BuildModeState => {
  const { cursor } = state;

  switch (cursor.kind) {
    case "stroke": {
      const at = cursor.points[cursor.points.length - 1];

      return commit(state, { kind: "hover", pointer: { at, wall: null, shiftKey: false } });
    }
    case "slide":
    case "erase":
      return commit(state, idleCursor);
    case "idle":
    case "hover":
      return state;
  }
};

/**
 * The whole of build mode's interaction as one pure transition, so every gesture
 * can be tested without a canvas and replayed in order.
 */
export const buildModeReducer = (state: BuildModeState, event: BuildModeEvent): BuildModeState => {
  switch (event.type) {
    case "selectTool":
      return { ...state, tool: event.tool, cursor: idleCursor };
    case "pointerMove":
      return pointerMove(state, event.pointer);
    case "pointerDown":
      return pointerDown(state, event.pointer);
    case "pointerUp":
      return pointerUp(state);
    case "pointerLeave":
      // Only resting belongs to the pointer's place; a drag survives it leaving.
      return state.cursor.kind === "hover" ? withCursor(state, idleCursor) : state;
    case "cancel":
      return withCursor(state, idleCursor);
    case "planChanged":
      return adoptPlan(state, event.plan);
  }
};

/**
 * Takes the stored plan as it now stands. A gesture still in hand carries on,
 * unless what it holds was taken away meanwhile, by another player or by the
 * stored plan refusing the change.
 */
const adoptPlan = (state: BuildModeState, plan: BuildPlan): BuildModeState => {
  const { cursor } = state;
  const stillThere =
    (cursor.kind !== "slide" || Object.hasOwn(plan.openings, cursor.opening)) &&
    (cursor.kind !== "erase" || Object.hasOwn(plan.walls, cursor.origin)) &&
    (cursor.kind !== "hover" ||
      cursor.pointer.wall === null ||
      Object.hasOwn(plan.walls, cursor.pointer.wall));

  return { ...state, plan, cursor: stillThere ? cursor : idleCursor };
};
