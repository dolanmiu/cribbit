import { asksToCopy, type Board } from "@cribbit/crib";

import type { CribSnapshot } from "../../../crib/cribSnapshot";
import { everyLabel, stillToDo } from "../pieceHooks";

/** Where a board is kept, for its card: here, or copied from elsewhere and how. */
export type Keeping = {
  /** Where it's really kept, as a link, or `null` when it's kept here. */
  readonly where: string | null;
  /** How its agent copies it, in its own words. */
  readonly wiring: string | null;
  /** Who copies it and how often, in a line. */
  readonly kept: string | null;
  /** Who's copying it or setting it up to be kept elsewhere now, if anyone. */
  readonly inHand: string | null;
};

/**
 * Where `board` is kept, as its card says it. Asking a critter to copy it, or
 * to keep it somewhere else, counts as in hand while the task is still to
 * do, so the card says who's on it rather than asking twice.
 */
export const keepingOf = (
  board: Board,
  crib: Pick<CribSnapshot, "critters" | "tasks">,
): Keeping => {
  const nameOf = (critterId: string): string =>
    crib.critters.find(({ id }) => id === critterId)?.name ?? "a critter that's left";
  const task = crib.tasks.find(
    ({ title, state, critterId }) =>
      critterId !== null && stillToDo.has(state) && asksToCopy(board.furnitureId, title),
  );
  const { keptIn } = board;

  return {
    where: keptIn?.where ?? null,
    wiring: keptIn?.wiring ?? null,
    kept:
      keptIn === null
        ? null
        : keptIn.everyMinutes === 0
          ? `Copied by ${nameOf(keptIn.critterId)}, when asked`
          : `Copied by ${nameOf(keptIn.critterId)}, again every ${everyLabel(keptIn.everyMinutes)}`,
    inHand: task?.critterId == null ? null : nameOf(task.critterId),
  };
};

/**
 * What's wrong with where a player says a board is kept, or `null` if
 * nothing is: an agent copies it from that address, and players open it.
 */
export const whereProblem = (where: string): string | null => {
  return /^https?:\/\/\S+$/.test(where.trim())
    ? null
    : "Paste the board's web address, such as a Notion database's link.";
};
