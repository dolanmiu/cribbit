import type { AgentStatus, AgentSummary } from "@cribbit/core/domain";
import type { Breaks, CritterNeeds } from "@cribbit/crib";
import type { CritterSpecies } from "@cribbit/models";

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
};

/** A household always has someone in it, so the HUD always has a critter in view. */
export type Household = readonly [Critter, ...Critter[]];

/** Status words written for people glancing at the HUD, not for logs. */
export const critterStatusLabels: Readonly<Record<AgentStatus, string>> = {
  working: "Working",
  blocked: "Needs you",
  complete: "Done",
};

/**
 * Looks a critter up by id, falling back to the first resident so a selection
 * that has left the household still leaves someone in view rather than no one.
 */
export function findCritter(household: Household, id: string): Critter {
  return household.find((critter) => critter.id === id) ?? household[0];
}
