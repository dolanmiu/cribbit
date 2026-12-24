import { limits } from "./limits";
import type { DocumentSchema, Timestamp } from "./schema";

/**
 * How a critter's free will is kept small. Everything a critter decides or
 * says of its own accord is a turn of a real agent, which costs its person
 * tokens, so there are only so many a day.
 */
export const freeWillSettings = {
  /** How many calls a day a critter makes for itself, until its person says otherwise. */
  usualDailyLimit: 20,
  /** The most its person can let it make. */
  mostDailyLimit: 500,
  /** The fewest real minutes between one choice and the next. */
  decideEveryMinutes: 10,
  /** How long a critter has nothing to do before it decides what to do about it. */
  idleForSeconds: 30,
  /** How long its agent has to make up its mind. */
  decideWithinSeconds: 90,
  /** The longest thought it has as it sets off, short enough to show over its head. */
  thoughtLength: 120,
  /** How many of its latest choices are kept, to show and so it does something else next. */
  mostKept: 5,
} as const;

/** The daily limits its person picks from; 0 turns free will off. */
export const freeWillChoices = [0, 10, 20, 50, 100] as const;

/** Something a critter chose to do with its own time. */
export type WhimDocument = {
  /** What it chose, in the HUD's words, such as "Watching the television". */
  readonly did: string;
  /** What it was thinking as it set off. */
  readonly thought: string;
  readonly atMs: number;
};

/**
 * What a critter does with its own time, under
 * `cribs/{cribId}/freeWills/{critterId}`: how many calls a day its agent may
 * make of its own accord, how many it has made today, and what it chose
 * lately. A critter nobody has set a limit for has none of its own, and goes
 * by `freeWillSettings.usualDailyLimit`.
 *
 * It's kept apart from the critter, as its schedule is, since it spends
 * somebody's tokens on somebody's own computer: only they may change it, and
 * their runner goes by nobody else's.
 */
export type FreeWillDocument = {
  /** The most calls it makes for itself in a day; 0 for none at all. */
  readonly dailyLimit: number;
  /** How many it has made since `callsUntilMs` last came round. */
  readonly calls: number;
  /** When the count starts again: midnight, where the computer running it is. */
  readonly callsUntilMs: number;
  /** What it chose lately, newest first. */
  readonly lately: readonly WhimDocument[];
  readonly writtenBy: string;
  readonly writtenAt: Timestamp;
};

/** A moment well past any a clock will say, in milliseconds since the epoch. */
const farOff = 10_000_000_000_000;

export const freeWillSchema: DocumentSchema<FreeWillDocument> = {
  dailyLimit: { kind: "int", min: 0, max: freeWillSettings.mostDailyLimit },
  calls: { kind: "int", min: 0, max: freeWillSettings.mostDailyLimit },
  callsUntilMs: { kind: "int", min: 0, max: farOff },
  lately: { kind: "list", maxSize: freeWillSettings.mostKept },
  writtenBy: { kind: "string", maxLength: limits.id },
  writtenAt: { kind: "timestamp" },
};
