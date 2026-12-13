import { currentTask } from "@cribbit/core/domain";
import { breaksOf, needsAt, workToReview } from "@cribbit/crib";

import type { Critter, Household } from "../critters/critter";
import { doingNow } from "../critters/doingNow";
import type { InhabitedCrib } from "./cribSnapshot";

/** The household at `minute`. */
export const householdAt = (crib: InhabitedCrib, minute: number): Household => {
  const kinds = crib.furniture.map(({ kind }) => kind);
  const [first, ...rest] = crib.critters.map((critter): Critter => {
    const needs = needsAt(critter.needs, critter.status, minute, breaksOf(critter), critter.meal);

    return {
      id: critter.id,
      name: critter.name,
      species: critter.species,
      status: critter.status,
      task: currentTask(crib.tasks, critter.id),
      needs,
      breaks: breaksOf(critter),
      activity: critter.activity,
      meal: critter.meal,
      doing: doingNow(critter.id, critter.meal, needs, minute, kinds),
      toLookOver: workToReview(crib.tasks, critter.id).length > 0,
    };
  });

  return [first, ...rest];
};
