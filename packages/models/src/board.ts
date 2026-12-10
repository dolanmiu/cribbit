import { limits } from "./limits";
import type { DocumentSchema, Timestamp } from "./schema";

/**
 * How big a kanban board gets. A board is read whole by an agent each time it
 * looks, and drawn whole in the meadow, so it holds what a team keeps on one
 * wall rather than a whole tracker.
 */
export const boardSettings = {
  /** The most columns, such as To do, Doing and Done. */
  mostColumns: 6,
  /** The most swim lanes, the rows that cut across the columns. */
  mostLanes: 6,
  /** The most cards on one board. */
  mostCards: 100,
  /** The longest note on a card, a paragraph or so. */
  noteLength: 1000,
} as const;

/** The columns a board starts with, until an agent sets its own. */
export const defaultColumns: readonly string[] = ["To do", "Doing", "Done"];

/**
 * How a kanban board is laid out, under `cribs/{cribId}/boards/{furnitureId}`:
 * one per board standing in the crib, under the piece's own id. Its cards are
 * documents of their own, so two agents adding cards at once never write over
 * each other. A board nobody has laid out yet has no document, and shows the
 * default columns.
 */
export type BoardDocument = {
  /** Its columns, left to right, each named in a word or two. */
  readonly columns: readonly string[];
  /** Its swim lanes, top to bottom, or none for a board that is one row. */
  readonly lanes: readonly string[];
  readonly setBy: string;
  readonly setAt: Timestamp;
};

export const boardSchema: DocumentSchema<BoardDocument> = {
  columns: { kind: "list", maxSize: boardSettings.mostColumns },
  lanes: { kind: "list", maxSize: boardSettings.mostLanes },
  setBy: { kind: "string", maxLength: limits.id },
  setAt: { kind: "timestamp" },
};

/**
 * One card on a kanban board, under `cribs/{cribId}/cards/{cardId}`. Agents
 * add and move cards with the crib's tools, as the person running them;
 * players see the board in the meadow and ask a critter to change it.
 */
export type CardDocument = {
  /** The board it's on. */
  readonly furnitureId: string;
  /** The work, in a line. */
  readonly title: string;
  /** Anything more about it, or empty. */
  readonly note: string;
  /** The column it's in, by name. */
  readonly column: string;
  /** The swim lane it's in, by name, or `null` on a board with none. */
  readonly lane: string | null;
  /** The critter whose agent is on it, or `null` for nobody yet. */
  readonly critterId: string | null;
  /** Where it sits in its column, lowest first. */
  readonly order: number;
  readonly writtenBy: string;
  readonly writtenAt: Timestamp;
};

export const cardSchema: DocumentSchema<CardDocument> = {
  furnitureId: { kind: "string", maxLength: limits.id },
  title: { kind: "string", maxLength: limits.title },
  note: { kind: "string", maxLength: boardSettings.noteLength },
  column: { kind: "string", maxLength: limits.name },
  lane: { kind: "string", maxLength: limits.name, nullable: true },
  critterId: { kind: "string", maxLength: limits.id, nullable: true },
  order: { kind: "number", min: -1e9, max: 1e9 },
  writtenBy: { kind: "string", maxLength: limits.id },
  writtenAt: { kind: "timestamp" },
};
