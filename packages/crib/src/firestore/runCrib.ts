import type { Firestore } from "firebase/firestore";

import { runnerSettings } from "@punktown/models";

import { createDutyPerformer } from "../runner/dutyPerformer";
import type { RunnerIdentity } from "../runner/runnerDuties";
import type { RunningCrib } from "../runningCrib";
import type { RunnerWrites } from "./runnerWrites";
import { watchRunningCrib } from "./watchRunningCrib";

/** What a runner hears about the crib it runs. */
export type CribListener = {
  /** Each new look at the crib, for a runner with more to do than its duties. */
  readonly onCrib?: (crib: RunningCrib) => void;
  /** The crib can no longer be watched, so the runner should stop. */
  readonly onError: (error: unknown) => void;
};

/**
 * Makes this computer one of those running `cribId` as `runner`, until the
 * returned function stops it. It does what `runnerDuties` says is its share,
 * both when the crib changes and on a steady tick, since time passing is a
 * change no listener hears. The terminal app and PunkTown's server both run a
 * crib this way; a browser tab does the same through React.
 *
 * Stopping removes the runner, so its critters are free at once rather than
 * waiting for the others to notice it has gone quiet.
 */
export const runCrib = (
  db: Firestore,
  writes: RunnerWrites,
  cribId: string,
  runner: RunnerIdentity,
  { onCrib, onError }: CribListener,
): (() => Promise<void>) => {
  const performDuties = createDutyPerformer(writes, cribId, runner);
  let latest: RunningCrib | null = null;
  const lookOver = (): void => {
    if (latest !== null) {
      performDuties(latest, Date.now());
    }
  };
  const unwatch = watchRunningCrib(
    db,
    cribId,
    (crib) => {
      latest = crib;
      onCrib?.(crib);
      lookOver();
    },
    onError,
  );
  const timer = setInterval(lookOver, runnerSettings.dutyTickSeconds * 1000);

  return async () => {
    clearInterval(timer);
    unwatch();
    await writes.stopRunner(cribId, runner.id).catch(() => {});
  };
};
