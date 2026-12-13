import type { AgentSummary } from "@cribbit/core/domain";
import type { Breaks, CritterNeeds, StoredMeal } from "@cribbit/crib";
import type { AgentActivity, CritterSpecies } from "@cribbit/models";

export type { CritterSpecies } from "@cribbit/models";

/**
 * An agent as it lives in the meadow. The shared summary says how its work is
 * going; species, task and needs are life-sim detail that stays in the web app,
 * so core's domain stays portable to surfaces with no meadow at all.
 */
export type Critter = AgentSummary & {
  species: CritterSpecies;
  task: string;
  needs: CritterNeeds;
  /** When it goes off to see to a need: whenever it likes, or only between its agent's tasks. */
  breaks: Breaks;
  /** What its agent is doing right now, while it works; `null` otherwise. */
  activity: AgentActivity | null;
  /** The meal it last made, which it may still be making or eating; `null` if it never has. */
  meal: StoredMeal | null;
  /**
   * What it's doing about a meal or its wash right now, in the HUD's words
   * ("Cooking an omelette on the hob", "Having a bubble bath"); `null` while
   * it's doing neither.
   */
  doing: string | null;
  /** Whether finished work of its waits for someone to look it over; absent for none. */
  toLookOver?: boolean;
};

/** A household always has someone in it, so the HUD always has a critter in view. */
export type Household = readonly [Critter, ...Critter[]];

/**
 * Looks a critter up by id, falling back to the first resident so a selection
 * that has left the household still leaves someone in view rather than no one.
 */
export const findCritter = (household: Household, id: string): Critter => {
  return household.find((critter) => critter.id === id) ?? household[0];
};
