import { useEffect, useMemo, useRef, useState } from "react";

import { createDutyPerformer, type RunnerIdentity } from "@punktown/crib";
import { runnerSettings } from "@punktown/models";

import type { Account } from "../../account/account";
import type { CribSnapshot } from "../cribSnapshot";
import type { CribStore } from "../cribStore";

/**
 * A write the rules refused was overtaken by another runner, or by this one
 * going quiet. The next look at the crib works out afresh what is needed.
 */
const overtaken = (): void => {};

/**
 * Makes this tab one of the computers running a local crib, for as long as it
 * shows the crib. It writes itself into the crib, beats while it is open, and
 * does whatever `runnerDuties` says is its share: keeping the clock, claiming
 * and handing back critters, and recording their needs. A hosted crib runs on
 * PunkTown's servers, so a tab only watches it.
 *
 * Leaving the crib removes the runner, which frees its critters at once. A tab
 * that is closed, crashes or loses its connection cannot say so, so it stops
 * beating instead, and the others take its critters over once the rules count
 * it as gone.
 */
export const useCribRunner = (cribs: CribStore, crib: CribSnapshot, account: Account): void => {
  const [runner] = useState((): RunnerIdentity => ({
    id: crypto.randomUUID(),
    uid: account.uid,
    displayName: account.displayName,
    kind: "browser",
    home: null,
    capacity: runnerSettings.browserCapacity,
  }));
  const latest = useRef(crib);
  const { cribId } = crib;
  const performDuties = useMemo(
    () => createDutyPerformer(cribs, cribId, runner),
    [cribs, cribId, runner],
  );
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

    const lookOver = (): void => performDuties(latest.current, Date.now());

    lookOver();
    const timer = window.setInterval(lookOver, runnerSettings.dutyTickSeconds * 1000);

    return () => window.clearInterval(timer);
  }, [performDuties, isLocal, crib]);
};
