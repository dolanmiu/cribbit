import { closestOnPath } from "../geometry/polyline";
import type { Vec2 } from "../geometry/vec2";
import { fitOpening } from "../openings/openingFit";
import {
  type BuildPlan,
  nextOpeningId,
  type OpeningId,
  openingNear,
  type WallId,
} from "../plan/buildPlan";
import type { BuildAction } from "../plan/buildPlanReducer";
import type { BuildModeState, PlanPointer } from "./buildModeState";
import { type BuildGesture, buildTools } from "./buildTools";
import { strokePaths } from "./strokePaths";

/** Where along a wall the pointer is. */
const offsetOn = (plan: BuildPlan, wall: WallId, at: Vec2): number => {
  return closestOnPath(plan.walls[wall].path, at).offset;
};

/**
 * What resting the pointer on a wall would do. Over a fitting, the fit tools do
 * nothing until pressed, because pressing there picks the fitting up to slide it.
 */
const hoverAction = (
  plan: BuildPlan,
  gesture: BuildGesture,
  pointer: PlanPointer,
): BuildAction | null => {
  const wall = pointer.wall;

  if (wall === null || !Object.hasOwn(plan.walls, wall) || gesture.kind === "draw") {
    return null;
  }

  const opening = openingNear(plan, wall, pointer.at);

  if (gesture.kind === "remove") {
    return opening === null
      ? { type: "remove", walls: [wall], openings: [] }
      : { type: "remove", walls: [], openings: [opening.id] };
  }

  if (opening !== null) {
    return null;
  }

  const wanted = offsetOn(plan, wall, pointer.at);
  const offset = fitOpening(plan, wall, gesture.fitting, wanted, null) ?? wanted;

  return { type: "fitOpening", id: nextOpeningId(plan), wall, kind: gesture.fitting, offset };
};

/** Sliding keeps a fitting on its own wall, at the nearest place it fits. */
const slideAction = (plan: BuildPlan, id: OpeningId, at: Vec2): BuildAction => {
  const opening = plan.openings[id];
  const wanted = offsetOn(plan, opening.wall, at);
  const offset = fitOpening(plan, opening.wall, opening.kind, wanted, id) ?? opening.offset;

  return { type: "moveOpening", id, offset };
};

/**
 * What the active tool would do if the visitor let go right now. The preview and
 * the commit both read this, so what is shown is exactly what gets built.
 */
export const pendingAction = (state: BuildModeState): BuildAction | null => {
  const { cursor, plan } = state;

  switch (cursor.kind) {
    case "idle":
      return null;
    case "hover":
      return hoverAction(plan, buildTools[state.tool].gesture, cursor.pointer);
    case "stroke": {
      const paths = strokePaths(plan, state.lot, cursor.points, cursor.straight);

      return paths.length === 0 ? null : { type: "buildWalls", paths };
    }
    case "slide":
      return slideAction(plan, cursor.opening, cursor.at);
    case "erase":
      return { type: "remove", walls: cursor.walls, openings: cursor.openings };
  }
};
