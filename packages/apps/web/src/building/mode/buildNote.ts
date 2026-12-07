import { openingSpecs } from "../openings/openingKind";
import { openingAt } from "../plan/buildPlan";
import { type BuildAction, isActionAllowed } from "../plan/buildPlanReducer";
import type { BuildModeState } from "./buildModeState";
import { buildTools } from "./buildTools";

/**
 * The status line while building: the tool's hint, unless the pending change needs
 * explaining, such as a wall that will not go up or a fitting about to come out.
 */
export function describeBuildNote(state: BuildModeState, action: BuildAction | null): string {
  if (action?.type === "raiseWalls" && !isActionAllowed(state.plan, action)) {
    return "Walls can't cross a diagonal wall";
  }

  const opening = action?.type === "removeOpening" ? openingAt(state.plan, action.key) : null;

  return opening === null
    ? buildTools[state.tool].hint
    : `Click to take out this ${openingSpecs[opening].label}`;
}
