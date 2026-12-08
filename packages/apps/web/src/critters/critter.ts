import type { AgentStatus, AgentSummary } from "@cribbit/core/domain";
import type { Breaks, CritterNeeds } from "@cribbit/crib";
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
};

/** A household always has someone in it, so the HUD always has a critter in view. */
export type Household = readonly [Critter, ...Critter[]];

/** Status words written for people glancing at the HUD, not for logs. */
export const critterStatusLabels: Readonly<Record<AgentStatus, string>> = {
  working: "Working",
  blocked: "Needs you",
  complete: "Done",
};

/** What a working critter's agent is doing, in the same words, for a glance at the HUD. */
export const activityLabels: Readonly<Record<AgentActivity, string>> = {
  reading: "Reading",
  writing: "Writing",
  searching: "Searching",
  running: "Running a command",
  fetching: "Fetching from the web",
  thinking: "Thinking",
};

/**
 * What the HUD says a critter is up to: what its agent is doing while it
 * works, when the agent says, and otherwise its status.
 */
export const statusLabelOf = ({
  status,
  activity,
}: Pick<Critter, "status" | "activity">): string => {
  return status === "working" && activity !== null
    ? activityLabels[activity]
    : critterStatusLabels[status];
};

/**
 * Looks a critter up by id, falling back to the first resident so a selection
 * that has left the household still leaves someone in view rather than no one.
 */
export const findCritter = (household: Household, id: string): Critter => {
  return household.find((critter) => critter.id === id) ?? household[0];
};
