import { limits, memorySettings } from "@punktown/models";

import { goesBy } from "../briefs/mayDirect";
import type { RunningCrib } from "../runningCrib";

/** What a critter remembers, as every reader sees it. */
export type StoredMemory = {
  readonly critterId: string;
  /** All of it; blank once wiped. */
  readonly text: string;
  readonly writtenBy: string;
  readonly writtenAtMs: number;
};

/** What `memory` says, or `null` when there's none, or it's been wiped. */
const saidIn = (memory: Pick<StoredMemory, "text"> | null): string | null =>
  memory === null || memory.text.trim() === "" ? null : memory.text;

/**
 * What a critter's agent, run by `uid`, remembers from earlier tasks: only
 * what its own person's agents, or they themselves, had it remember.
 */
export const ownMemory = (
  memory: Pick<StoredMemory, "text" | "writtenBy"> | null,
  uid: string,
): string | null => (memory?.writtenBy === uid ? saidIn(memory) : null);

/** What a critter remembers at `nowMs`, for the household to read, or `null` with nothing yet. */
export const memoryOf = (
  crib: Pick<RunningCrib, "critters" | "runners">,
  memories: readonly StoredMemory[],
  critterId: string,
  nowMs: number,
): StoredMemory | null => {
  const memory = goesBy(crib, memories, critterId, nowMs);

  return saidIn(memory) === null ? null : memory;
};

/** Why a critter can't remember `text`, in words its agent or its person can act on, or `null`. */
export const memoryProblem = (text: string): string | null =>
  text.length > memorySettings.textLength
    ? `A memory holds at most ${memorySettings.textLength.toLocaleString("en-GB")} characters, and that's ` +
      `${text.length.toLocaleString("en-GB")}: keep only what a later task would want to know.`
    : null;

/**
 * The note a critter's memory was kept in, in a filing cabinet, before it had
 * one of its own. Its runner moves it out (`MemoryStore.unfile`).
 */
export const filedMemoryId = (critterId: string): string =>
  `memory-${critterId}`.slice(0, limits.id);
