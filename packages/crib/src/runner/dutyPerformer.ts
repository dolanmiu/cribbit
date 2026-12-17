import type { RunnerWrites } from "../firestore/runnerWrites";
import type { RunningCrib } from "../runningCrib";
import { measureClockDrift } from "./clockDrift";
import { dutyKey, runnerDuties, type RunnerDuty, type RunnerIdentity } from "./runnerDuties";

/**
 * A write the rules refused was overtaken by another runner, or by this one
 * going quiet. The next look at the crib works out afresh what is needed.
 */
const overtaken = (): void => {};

/** The duties that stamp the runner's heartbeat with the server's time. */
const stampsBeat: ReadonlySet<RunnerDuty["type"]> = new Set(["join", "heartbeat"]);

/**
 * Carries out `runner`'s share of running a crib, each time it is handed the
 * crib as it now stands. Every kind of runner looks over its duties both when
 * the crib changes and on a steady tick, and the two overlap, so a duty already
 * under way is never started a second time. Refused writes are dropped rather
 * than retried, since the next look decides afresh.
 *
 * It's handed the time on this computer's clock, and judges the crib by the
 * server's, as its own heartbeats measure it (`measureClockDrift`), since the
 * stamps it compares and the rules that judge its writes both keep the
 * server's time.
 */
export const createDutyPerformer = (
  writes: Pick<RunnerWrites, "perform">,
  cribId: string,
  runner: RunnerIdentity,
): ((crib: RunningCrib, nowMs: number) => void) => {
  const inFlight = new Set<string>();
  const drift = measureClockDrift();

  return (crib, localNowMs) => {
    drift.saw(crib.runners.find(({ id }) => id === runner.id)?.heartbeatAtMs ?? null);

    for (const duty of runnerDuties(crib, runner.id, localNowMs + drift.offsetMs())) {
      const key = dutyKey(duty);
      const beats = stampsBeat.has(duty.type);

      if (!inFlight.has(key)) {
        inFlight.add(key);

        if (beats) {
          drift.sent(Date.now());
        }

        writes
          .perform(cribId, runner, duty)
          .then(
            () => beats && drift.landed(Date.now()),
            () => {
              if (beats) {
                drift.failed();
              }

              overtaken();
            },
          )
          .finally(() => inFlight.delete(key));
      }
    }
  };
};
