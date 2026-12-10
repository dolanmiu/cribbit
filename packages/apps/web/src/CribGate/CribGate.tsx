import { useCallback, useMemo } from "react";

import { nextOrder } from "@cribbit/crib";

import type { Account } from "../account/account";
import { useSignedIn } from "../account/AccountContext";
import type { CribStore, InhabitedCrib, OpenCrib } from "../crib/cribSnapshot";
import { useCribRunner } from "../crib/runner/useCribRunner";
import { type CribState, useCrib } from "../crib/useCrib";
import { useOwnersTimeZone } from "../crib/useOwnersTimeZone";
import { IsometricRtsDemo } from "../IsometricRtsDemo";
import { MeadowNotice } from "../MeadowBackdrop/MeadowBackdrop";

const notices: Readonly<Record<Exclude<CribState["kind"], "open">, string>> = {
  opening: "Opening your crib…",
  failed: "Your crib couldn't be opened. Check your connection, then refresh to try again.",
  empty: "Nobody lives in this crib yet.",
};

/** Reports a write the crib turned down, which leaves the meadow as it was. */
const reportFailedWrite = (error: unknown) => {
  console.error("A change to the crib didn't save.", error);
};

/**
 * Opens the signed-in person's crib before the meadow shows it, so the stage
 * only ever draws a crib Firestore has reported.
 */
export const CribGate = ({ cribs }: { cribs: CribStore }) => {
  const { account } = useSignedIn();
  const state = useCrib(cribs, account);

  if (state.kind !== "open") {
    return <MeadowNotice>{notices[state.kind]}</MeadowNotice>;
  }

  return <OpenMeadow account={account} crib={state.crib} cribs={cribs} />;
};

type OpenMeadowProps = {
  account: Account;
  crib: InhabitedCrib;
  cribs: CribStore;
};

/**
 * The meadow over an open crib, writing every change back for everyone in it
 * to see. While it is open, this tab is one of the computers running the crib.
 */
const OpenMeadow = ({ account, crib, cribs }: OpenMeadowProps) => {
  const { cribId } = crib;
  const { uid } = account;

  useCribRunner(cribs, crib, account);
  useOwnersTimeZone(cribs, crib, uid);
  const writes = useMemo(
    (): Omit<OpenCrib, "crib" | "queueTask"> => ({
      setClock: (clock) => {
        cribs.setClock(cribId, clock).catch(reportFailedWrite);
      },
      editPlan: (action) => cribs.editPlan(cribId, uid, action),
      restorePlan: (from, to) => cribs.restorePlan(cribId, uid, from, to),
      setHosting: (hosting) => cribs.setHosting(cribId, hosting),
      answerQuestion: (critterId, questionId, answer) =>
        cribs.answerQuestion(cribId, critterId, questionId, answer),
      addPlugin: (plugin) => cribs.addPlugin(cribId, uid, { id: crypto.randomUUID(), ...plugin }),
      removePlugin: (pluginId) => {
        cribs.removePlugin(cribId, pluginId).catch(reportFailedWrite);
      },
      withdrawTask: (taskId) => {
        cribs.withdraw(cribId, taskId).catch(reportFailedWrite);
      },
      placeFurniture: (piece) => {
        cribs
          .placeFurniture(cribId, uid, { id: crypto.randomUUID(), ...piece })
          .catch(reportFailedWrite);
      },
      moveFurniture: (id, setting) => {
        cribs.moveFurniture(cribId, id, setting).catch(reportFailedWrite);
      },
      removeFurniture: (id) => {
        cribs.removeFurniture(cribId, id).catch(reportFailedWrite);
      },
    }),
    [cribs, cribId, uid],
  );
  // A new task goes to the back of the critter's queue as this player last saw it.
  const queueTask = useCallback(
    (critterId: string, title: string) =>
      cribs.queue(cribId, {
        id: crypto.randomUUID(),
        critterId,
        title,
        order: nextOrder(crib, critterId),
        createdBy: uid,
      }),
    [cribs, cribId, uid, crib],
  );

  return <IsometricRtsDemo crib={crib} queueTask={queueTask} {...writes} />;
};
