import { currentTask } from "@cribbit/core/domain";
import { breaksOf, mealActivity, needsAt, workToReview } from "@cribbit/crib";

import type { Critter, Household } from "../critters/critter";
import type { InhabitedCrib } from "./cribSnapshot";

/** The household at `minute`. */
export const householdAt = (crib: InhabitedCrib, minute: number): Household => {
  const [first, ...rest] = crib.critters.map((critter): Critter => ({
    id: critter.id,
    name: critter.name,
    species: critter.species,
    status: critter.status,
    task: currentTask(crib.tasks, critter.id),
    needs: needsAt(critter.needs, critter.status, minute, breaksOf(critter), critter.meal),
    breaks: breaksOf(critter),
    activity: critter.activity,
    meal: critter.meal,
    cooking: mealActivity(critter.meal, minute),
    toLookOver: workToReview(crib.tasks, critter.id).length > 0,
  }));

  return [first, ...rest];
};
