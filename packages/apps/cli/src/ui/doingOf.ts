import {
  activityOf,
  critterNeedsAt,
  minuteAt,
  needSpecs,
  type RunningCrib,
  type StoredCritter,
} from "@punktown/crib";

/**
 * What a critter is doing at `nowMs` besides its agent's work, in the words
 * the meadow's card uses, or `null` when it's nothing in particular. Every
 * part of the screen says it this way, so no two disagree.
 */
export const doingOf = (
  crib: RunningCrib,
  critter: StoredCritter,
  nowMs: number,
): string | null => {
  const minute = minuteAt(crib.clock, nowMs);
  const needs = critterNeedsAt(critter, minute);

  return (
    activityOf(critter, needs, minute, crib.furniture) ??
    (needs.tending === null ? null : needSpecs[needs.tending].activity)
  );
};
