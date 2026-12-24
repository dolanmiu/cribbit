import type { FreeWillStore } from "../firestore/freeWillStore";
import {
  callsLeft,
  type FreeWillContents,
  freeWillOf,
  type StoredFreeWill,
} from "../freeWill/freeWill";
import type { RunningCrib } from "../runningCrib";
import { midnightAfter } from "../schedules/wallClock";
import { ownTimeZone } from "../timeZone";

/**
 * The calls a critter's agent makes of its own accord, deciding what to do
 * and chatting, which its person lets it have only so many of a day.
 */
export type OwnCalls = {
  /** What a critter may do with its own time, or `null` until the crib has said. */
  readonly freeWill: (crib: RunningCrib) => FreeWillContents | null;
  /**
   * Whether a critter, any in the crib, has a call left to make today: a
   * chat takes two. None has until the crib has said.
   */
  readonly anyLeft: (crib: RunningCrib, critterId: string) => boolean;
  /** Takes one of this critter's own, and says whether there was one to take. */
  readonly take: () => Promise<boolean>;
  readonly stop: () => void;
};

/**
 * Keeps count of what `critterId` spends on itself. The count is the crib's,
 * so it holds however many times its terminal starts again, and each day's
 * starts afresh at midnight on this computer.
 */
export const followOwnCalls = (options: {
  readonly cribId: string;
  readonly critterId: string;
  readonly uid: string;
  readonly freeWills: FreeWillStore;
  /** Hears that the crib has said something new. */
  readonly onChange: () => void;
  readonly onError: (error: unknown) => void;
}): OwnCalls => {
  const { cribId, critterId, uid, freeWills } = options;
  let written: readonly StoredFreeWill[] | null = null;
  const stop = freeWills.watch(
    cribId,
    (next) => {
      written = next;
      options.onChange();
    },
    options.onError,
  );

  return {
    freeWill: (crib) =>
      written === null ? null : freeWillOf(crib, written, critterId, Date.now()),
    anyLeft: (crib, id) => {
      const nowMs = Date.now();

      return written !== null && callsLeft(freeWillOf(crib, written, id, nowMs), nowMs) > 0;
    },
    take: () => {
      const nowMs = Date.now();

      return freeWills.change(cribId, uid, critterId, {
        kind: "call",
        nowMs,
        untilMs: midnightAfter(ownTimeZone(), nowMs),
      });
    },
    stop,
  };
};
