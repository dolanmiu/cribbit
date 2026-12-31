import { type FreeWillDocument, freeWillSettings, type WhimDocument } from "@punktown/models";

import { goesBy } from "../briefs/mayDirect";
import type { RunningCrib } from "../runningCrib";

/** What a critter may do with its own time, whoever said so. */
export type FreeWillContents = Pick<
  FreeWillDocument,
  "dailyLimit" | "calls" | "callsUntilMs" | "lately"
>;

/** A critter's free will, as every reader sees it. */
export type StoredFreeWill = FreeWillContents & {
  readonly critterId: string;
  readonly writtenBy: string;
};

/** A critter nobody has said anything of, which hasn't chosen anything yet. */
export const usualFreeWill: FreeWillContents = {
  dailyLimit: freeWillSettings.usualDailyLimit,
  calls: 0,
  callsUntilMs: 0,
  lately: [],
};

/** The free will a critter goes by at `nowMs`: what its own person said, or the usual. */
export const freeWillOf = (
  crib: Pick<RunningCrib, "critters" | "runners">,
  freeWills: readonly StoredFreeWill[],
  critterId: string,
  nowMs: number,
): FreeWillContents => goesBy(crib, freeWills, critterId, nowMs) ?? usualFreeWill;

/** How many calls a critter has made for itself so far today. */
export const callsToday = (
  { calls, callsUntilMs }: Pick<FreeWillContents, "calls" | "callsUntilMs">,
  nowMs: number,
): number => (nowMs < callsUntilMs ? calls : 0);

/** How many more it may make before midnight. */
export const callsLeft = (freeWill: FreeWillContents, nowMs: number): number =>
  Math.max(0, freeWill.dailyLimit - callsToday(freeWill, nowMs));

/** A change to a critter's free will, by its person or by whatever runs it. */
export type FreeWillChange =
  /** Its person says how many calls a day it may make for itself. */
  | { readonly kind: "limit"; readonly dailyLimit: number }
  /** It's about to make one, on the day that ends at `untilMs`. */
  | { readonly kind: "call"; readonly nowMs: number; readonly untilMs: number }
  /** It has chosen what to do. */
  | { readonly kind: "chose"; readonly whim: WhimDocument };

/** A critter's free will after `change`, or `null` when it has no calls left to make. */
export const changeFreeWill = (
  freeWill: FreeWillContents,
  change: FreeWillChange,
): FreeWillContents | null => {
  switch (change.kind) {
    case "limit":
      return { ...freeWill, dailyLimit: change.dailyLimit };
    case "call": {
      const { nowMs, untilMs } = change;

      return callsLeft(freeWill, nowMs) === 0
        ? null
        : { ...freeWill, calls: callsToday(freeWill, nowMs) + 1, callsUntilMs: untilMs };
    }
    case "chose":
      return {
        ...freeWill,
        lately: [change.whim, ...freeWill.lately].slice(0, freeWillSettings.mostKept),
      };
  }
};
