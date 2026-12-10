import type { StandingPiece } from "../firestore/furnitureStore";
import type { QueuedTask } from "../runningCrib";
import { boardOf, type Boards } from "./board";
import { furnitureSpecs } from "./catalogue";
import { copiesDue } from "./copiesDue";

/**
 * The task that asks a critter's agent to keep piece `pieceId`'s board in
 * `where`, such as a Notion database, and copy it here. It names the piece's
 * id and the tools to use, so any agent can take it from the title.
 */
export const keepElsewhereTitle = (pieceId: string, where: string): string => {
  return `${keepingElsewhere(pieceId)}${where}, copying it here with the cribbit tools`;
};

/** How every task asking to keep piece `pieceId`'s board elsewhere starts, wherever. */
const keepingElsewhere = (pieceId: string): string => {
  return `Keep the kanban board (piece ${pieceId}) in `;
};

/**
 * Whether `title` asks a critter's agent to copy piece `pieceId`'s board,
 * again or for the first time from somewhere new, so a card can tell it's
 * in hand.
 */
export const asksToCopy = (pieceId: string, title: string): boolean => {
  return title === copyAgainTitle(pieceId) || title.startsWith(keepingElsewhere(pieceId));
};

/** The task that asks a critter's agent to copy a board again, the way it was copied. */
export const copyAgainTitle = (pieceId: string): string => {
  return `Copy the kanban board (piece ${pieceId}) again from where it's kept`;
};

/** The key a board's last copy is remembered by, apart from any hook's. */
export const boardKey = (furnitureId: string): string => {
  return `${furnitureId} board`;
};

/**
 * The copies `critterId`'s agent is due to make at `nowMs`: one task title
 * for each board kept elsewhere that it copies, standing in the crib, whose
 * time has come (see `copiesDue`).
 */
export const boardsDue = (crib: {
  readonly furniture: readonly StandingPiece[];
  readonly boards: Boards;
  readonly tasks: readonly QueuedTask[];
  readonly critterId: string;
  readonly nowMs: number;
  readonly lastAsked: ReadonlyMap<string, number>;
}): { readonly key: string; readonly title: string }[] => {
  const copies = crib.furniture
    .filter(({ kind }) => furnitureSpecs[kind].keeps === "board")
    .map(({ id }) => {
      const { keptIn, setAtMs } = boardOf(id, crib.boards);

      return { key: boardKey(id), title: copyAgainTitle(id), keptIn, copiedAtMs: setAtMs };
    });

  return copiesDue(copies, crib);
};
