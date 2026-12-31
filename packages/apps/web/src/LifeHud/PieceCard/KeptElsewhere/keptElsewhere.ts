import type { KeptElsewhere } from "@punktown/models";

import type { CribSnapshot } from "../../../crib/cribSnapshot";
import { everyLabel, stillToDo } from "../pieceHooks";

type Crib = Pick<CribSnapshot, "critters" | "tasks">;

/** A critter's name, or a stand-in for one that's left the crib. */
const nameIn = (crib: Pick<CribSnapshot, "critters">, critterId: string): string =>
  crib.critters.find(({ id }) => id === critterId)?.name ?? "a critter that's left";

/** Who copies something kept elsewhere and how often, in a line. */
export const copiedLine = (keptIn: KeptElsewhere, crib: Pick<CribSnapshot, "critters">): string => {
  const by = nameIn(crib, keptIn.critterId);

  return keptIn.everyMinutes === 0
    ? `Copied by ${by}, when asked`
    : `Copied by ${by}, again every ${everyLabel(keptIn.everyMinutes)}`;
};

/**
 * Which critter has a task to do now whose title `asks` matches, if any: a
 * copy asked for counts as in hand while it's still to do, so a card says
 * who's on it rather than asking twice.
 */
export const inHandOf = (crib: Crib, asks: (title: string) => boolean): string | null => {
  const task = crib.tasks.find(
    ({ title, state, critterId }) => critterId !== null && stillToDo.has(state) && asks(title),
  );

  return task?.critterId == null ? null : nameIn(crib, task.critterId);
};

/**
 * What's wrong with where a player says something is kept, or `null` if
 * nothing is: an agent copies it from that address, and players open it.
 */
export const whereProblem = (where: string): string | null => {
  return /^https?:\/\/\S+$/.test(where.trim())
    ? null
    : "Paste its web address, such as a Notion page's link.";
};
