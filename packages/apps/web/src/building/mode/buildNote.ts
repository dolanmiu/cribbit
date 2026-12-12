import { openingSpecs } from "../openings/openingKind";
import { openingNear } from "../plan/buildPlan";
import { type BuildAction, isActionAllowed } from "../plan/buildPlanReducer";
import type { BuildModeState } from "./buildModeState";
import { buildTools } from "./buildTools";
import { strokeWalls } from "./strokePaths";

/** The fitting the pointer rests on, if a fit or remove tool is over one. */
const restingOn = (state: BuildModeState) => {
  const { cursor, plan } = state;

  if (cursor.kind !== "hover" || cursor.pointer.wall === null) {
    return null;
  }

  return Object.hasOwn(plan.walls, cursor.pointer.wall)
    ? openingNear(plan, cursor.pointer.wall, cursor.pointer.at)
    : null;
};

/**
 * The status line while building: the tool's hint, unless the pointer is on
 * something that needs explaining, such as a wall stopping at the pond, a
 * wall with no room for a fitting, or a fitting that pressing would pick up
 * or take out.
 */
export const describeBuildNote = (state: BuildModeState, action: BuildAction | null): string => {
  const { gesture, hint } = buildTools[state.tool];
  const { cursor } = state;

  if (cursor.kind === "stroke") {
    const { stoppedAt } = strokeWalls(state.plan, state.lot, cursor.points, cursor.straight);

    if (stoppedAt !== null) {
      return `Walls stop at ${stoppedAt.name}`;
    }
  }

  if (action?.type === "fitOpening" && !isActionAllowed(state.plan, action)) {
    return `No room for a ${openingSpecs[action.kind].label} here`;
  }

  const opening = gesture.kind === "draw" ? null : restingOn(state);

  if (opening === null) {
    return hint;
  }

  const { label } = openingSpecs[opening.kind];

  return gesture.kind === "remove"
    ? `Click to take out this ${label}`
    : `Drag to slide this ${label}`;
};
