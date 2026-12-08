import type { Path } from "../geometry/polyline";
import { fitOpening } from "../openings/openingFit";
import type { OpeningKind } from "../openings/openingKind";
import type { BuildPlan, OpeningId, WallId } from "./buildPlan";
import { insertPath } from "./insertPath";
import { deleteWall, draftOf, type PlanDraft } from "./planDraft";
import { tidyPlan } from "./tidyPlan";

/** A change to the plan, described by what should end up built. */
export type BuildAction =
  | { readonly type: "buildWalls"; readonly paths: readonly Path[] }
  | {
      readonly type: "fitOpening";
      readonly id: OpeningId;
      readonly wall: WallId;
      readonly kind: OpeningKind;
      readonly offset: number;
    }
  | { readonly type: "moveOpening"; readonly id: OpeningId; readonly offset: number }
  | {
      readonly type: "remove";
      readonly walls: readonly WallId[];
      readonly openings: readonly OpeningId[];
    };

/**
 * Whether an action can go ahead as described. Previews ask this too, so a
 * fitting with no room shows as blocked instead of silently doing nothing.
 */
export const isActionAllowed = (plan: BuildPlan, action: BuildAction): boolean => {
  switch (action.type) {
    case "buildWalls":
      return action.paths.length > 0;
    case "fitOpening":
      return (
        Object.hasOwn(plan.walls, action.wall) &&
        !Object.hasOwn(plan.openings, action.id) &&
        fitOpening(plan, action.wall, action.kind, action.offset, null) === action.offset
      );
    case "moveOpening": {
      const opening = Object.hasOwn(plan.openings, action.id) ? plan.openings[action.id] : null;

      return (
        opening !== null &&
        fitOpening(plan, opening.wall, opening.kind, action.offset, action.id) === action.offset
      );
    }
    case "remove":
      return true;
  }
};

/** Runs graph edits on a private draft, then tidies, so every plan comes out in its simplest shape. */
const edit = (plan: BuildPlan, change: (draft: PlanDraft) => void): BuildPlan => {
  const draft = draftOf(plan);

  change(draft);
  tidyPlan(draft);

  return draft;
};

/**
 * Applies one change to the plan. Anything not allowed leaves the plan as it
 * was, so a stray gesture can never leave half a wall behind.
 */
export const buildPlanReducer = (plan: BuildPlan, action: BuildAction): BuildPlan => {
  if (!isActionAllowed(plan, action)) {
    return plan;
  }

  switch (action.type) {
    case "buildWalls":
      return edit(plan, (draft) => action.paths.forEach((path) => insertPath(draft, path)));
    case "fitOpening": {
      const { id, wall, kind, offset } = action;

      return {
        ...plan,
        openings: { ...plan.openings, [id]: { id, wall, kind, offset } },
        nextId: plan.nextId + 1,
      };
    }
    case "moveOpening": {
      const opening = { ...plan.openings[action.id], offset: action.offset };

      return { ...plan, openings: { ...plan.openings, [action.id]: opening } };
    }
    case "remove":
      return edit(plan, (draft) => {
        action.openings.forEach((id) => delete draft.openings[id]);
        action.walls
          .filter((id) => Object.hasOwn(draft.walls, id))
          .forEach((id) => deleteWall(draft, id));
      });
  }
};
