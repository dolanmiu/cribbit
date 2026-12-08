import { limits } from "./limits";
import type { DocumentSchema, Timestamp } from "./schema";

/**
 * What one of a piece's hooks shows, under `cribs/{cribId}/hooks/{hookId}`,
 * with the id from `hookDocumentId`. A hook is something a piece of furniture
 * can show from the world outside the crib, such as what's on a calendar
 * today, and an agent wires it up: it finds where the value comes from with
 * whatever tools it has (a calendar, an inbox, a build) and writes it here.
 *
 * Hooks live beside the furniture rather than inside it, so an agent writing
 * one never touches where a piece stands, and a piece placed before hooks
 * existed needs nothing changed.
 */
export type HookDocument = {
  /** The piece that shows it. */
  readonly furnitureId: string;
  /** Which of the piece's hooks it is, as its catalogue entry names it. */
  readonly hook: string;
  /** What it shows now, as text: a count or a level is written as its number. */
  readonly value: string;
  /** How the agent wired it up, in its own words, so anyone can see where the value comes from. */
  readonly wiring: string;
  /** How often it should be looked up again, in minutes, or 0 for only when someone asks. */
  readonly everyMinutes: number;
  /** The critter whose agent wired it, which is the one that looks it up again. */
  readonly critterId: string;
  readonly setBy: string;
  readonly setAt: Timestamp;
};

/** The most often a hook is looked up again: every agent turn costs tokens, so not more than hourly. */
export const hookMinutes = { least: 60, most: 7 * 24 * 60 } as const;

export const hookSchema: DocumentSchema<HookDocument> = {
  furnitureId: { kind: "string", maxLength: limits.id },
  hook: { kind: "string", maxLength: limits.name },
  value: { kind: "string", maxLength: limits.hookValue },
  wiring: { kind: "string", maxLength: limits.wiring },
  everyMinutes: { kind: "int", min: 0, max: hookMinutes.most },
  critterId: { kind: "string", maxLength: limits.id },
  setBy: { kind: "string", maxLength: limits.id },
  setAt: { kind: "timestamp" },
};

/**
 * The id of the document holding `hook` on piece `furnitureId`. One document
 * per hook, so writing it again replaces what it showed, and the rules can
 * check the id matches what the document says it is.
 */
export const hookDocumentId = (furnitureId: string, hook: string): string => {
  return `${furnitureId}_${hook}`;
};
