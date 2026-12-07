import { useEffect, useRef, useState } from "react";

import type { Account } from "../../account/account";
import type { CribSnapshot, CribStore } from "../cribSnapshot";
import { dutyKey, runnerDuties, type RunnerIdentity } from "./runnerDuties";

/** How many critters a browser tab offers to run at once. */
export const browserCapacity = 8;

/**
 * How often a runner looks over its duties when nothing in the crib has
 * changed, which is how it notices another runner has stopped beating.
 */
export const dutyTickMs = 5000;

/**
 * A write the rules refused was overtaken by another runner, or by this one
 * going quiet. The next look at the crib works out afresh what is needed.
 */
function overtaken(): void {}

/**
 * Makes this tab one of the computers running a local crib, for as long as it
 * shows the crib. It writes itself into the crib, beats while it is open, and
 * does whatever `runnerDuties` says is its share: keeping the clock, claiming
 * and handing back critters, and recording their needs. A hosted crib runs on
 * Cribbit's servers, so a tab only watches it.
 *
 * Leaving the crib removes the runner, which frees its critters at once. A tab
 * that is closed, crashes or loses its connection cannot say so, so it stops
 * beating instead, and the others take its critters over once the rules count
 * it as gone.
 */
export function useCribRunner(cribs: CribStore, crib: CribSnapshot, account: Account): void {
  const [runner] = useState((): RunnerIdentity => ({
    id: crypto.randomUUID(),
    uid: account.uid,
    displayName: account.displayName,
    kind: "browser",
    capacity: browserCapacity,
  }));
  const latest = useRef(crib);
  const inFlight = useRef(new Set<string>());
  const { cribId } = crib;
  const isLocal = crib.hosting === "local";

  useEffect(() => {
    latest.current = crib;
  }, [crib]);

  useEffect(() => {
    if (!isLocal) {
      return;
    }

    return () => {
      cribs.stopRunner(cribId, runner.id).catch(overtaken);
    };
  }, [cribs, cribId, isLocal, runner]);

  useEffect(() => {
    if (!isLocal) {
      return;
    }

    const performDuties = (): void => {
      for (const duty of runnerDuties(latest.current, runner.id, Date.now())) {
        const key = dutyKey(duty);

        if (!inFlight.current.has(key)) {
          inFlight.current.add(key);
          cribs
            .perform(cribId, runner, duty)
            .catch(overtaken)
            .finally(() => inFlight.current.delete(key));
        }
      }
    };

    performDuties();
    const timer = window.setInterval(performDuties, dutyTickMs);

    return () => window.clearInterval(timer);
  }, [cribs, cribId, isLocal, runner, crib]);
}
