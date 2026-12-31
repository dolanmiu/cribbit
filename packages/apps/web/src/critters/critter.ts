import type { AgentSummary } from "@punktown/core/domain";
import type { Breaks, CritterNeeds, StoredMeal, StoredOrder } from "@punktown/crib";
import type { AgentActivity, AgentErrand, CritterSpecies } from "@punktown/models";

export type { CritterSpecies } from "@punktown/models";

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
  /** What its agent is doing at its desk, while it works; `null` otherwise. */
  activity: AgentActivity | null;
  /** The tool its agent is using away from its desk; `null` while it's at its desk. */
  errand: AgentErrand | null;
  /** When its runner last heard from its agent, once the agent has gone quiet at work; `null` otherwise. */
  quietSinceMs: number | null;
  /** The meal it last made, which it may still be making or eating; `null` if it never has. */
  meal: StoredMeal | null;
  /** What someone last sent it to do, which it may be at; `null` if nobody has. */
  order: StoredOrder | null;
  /**
   * What it's doing right now, in the HUD's words, beyond the need it's
   * seeing to ("Cooking an omelette on the hob", "Having a bubble bath",
   * "Watching the television"); `null` while it's doing nothing more particular.
   */
  doing: string | null;
  /** Whether finished work of its waits for someone to look it over; absent for none. */
  toLookOver?: boolean;
  /** Whether critters that work for it are still at parts of its work; absent for none. */
  teamAtWork?: boolean;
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
