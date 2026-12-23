import { type BuildPlan, emptyPlan } from "@cribbit/crib/ground";
import type { PlanDocument } from "@cribbit/models";

/** The stored plan as the meadow builds on it, or an empty plot if none is stored yet. */
export const planOf = (stored: PlanDocument | undefined): BuildPlan => {
  return stored === undefined
    ? emptyPlan
    : {
        nodes: stored.nodes,
        walls: stored.walls,
        openings: stored.openings,
        nextId: stored.nextId,
      };
};
