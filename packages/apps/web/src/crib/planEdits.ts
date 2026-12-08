import { type BuildPlan, nextOpeningId } from "../building/plan/buildPlan";
import { type BuildAction, buildPlanReducer } from "../building/plan/buildPlanReducer";

/**
 * Replays one building gesture on the plan as it is stored now, which may have
 * moved on since the player saw it. A new fitting takes the stored plan's next
 * id, so two players fitting at once never claim the same one. A gesture that
 * no longer fits (its wall is gone, or someone filled the gap) changes nothing.
 */
export const rebaseEdit = (stored: BuildPlan, action: BuildAction): BuildPlan => {
  return buildPlanReducer(
    stored,
    action.type === "fitOpening" ? { ...action, id: nextOpeningId(stored) } : action,
  );
};
