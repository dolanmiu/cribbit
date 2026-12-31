import { currentTask } from "@punktown/core/domain";
import { activityOf, breaksOf, critterNeedsAt, isTeamAtWork, workToReview } from "@punktown/crib";

import type { Critter, Household } from "../critters/critter";
import type { InhabitedCrib } from "./cribSnapshot";

/** The household at `minute`. */
export const householdAt = (crib: InhabitedCrib, minute: number): Household => {
  const [first, ...rest] = crib.critters.map((critter): Critter => {
    const needs = critterNeedsAt(critter, minute);

    return {
      id: critter.id,
      name: critter.name,
      species: critter.species,
      status: critter.status,
      task: currentTask(crib.tasks, critter.id),
      needs,
      breaks: breaksOf(critter),
      activity: critter.activity,
      errand: critter.errand,
      quietSinceMs: critter.quietSinceMs,
      meal: critter.meal,
      order: critter.order,
      doing: activityOf(critter, needs, minute, crib.furniture),
      toLookOver: workToReview(crib.tasks, critter.id).length > 0,
      teamAtWork: isTeamAtWork(critter.id, crib),
    };
  });

  return [first, ...rest];
};
