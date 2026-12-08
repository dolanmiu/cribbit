import type { RunnerWrites } from "../firestore/runnerWrites";
import type { RunningCrib } from "../runningCrib";
import { dutyKey, runnerDuties, type RunnerIdentity } from "./runnerDuties";

/**
 * A write the rules refused was overtaken by another runner, or by this one
 * going quiet. The next look at the crib works out afresh what is needed.
 */
const overtaken = (): void => {};

/**
 * Carries out `runner`'s share of running a crib, each time it is handed the
 * crib as it now stands. Every kind of runner looks over its duties both when
 * the crib changes and on a steady tick, and the two overlap, so a duty already
 * under way is never started a second time. Refused writes are dropped rather
 * than retried, since the next look decides afresh.
 */
export const createDutyPerformer = (
  writes: Pick<RunnerWrites, "perform">,
  cribId: string,
  runner: RunnerIdentity,
): ((crib: RunningCrib, nowMs: number) => void) => {
  const inFlight = new Set<string>();

  return (crib, nowMs) => {
    for (const duty of runnerDuties(crib, runner.id, nowMs)) {
      const key = dutyKey(duty);

      if (!inFlight.has(key)) {
        inFlight.add(key);
        writes
          .perform(cribId, runner, duty)
          .catch(overtaken)
          .finally(() => inFlight.delete(key));
      }
    }
  };
};
