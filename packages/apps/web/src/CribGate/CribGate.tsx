import { useMemo } from "react";

import type { Account } from "../account/account";
import { useSignedIn } from "../account/AccountContext";
import type { CribStore, InhabitedCrib, OpenCrib } from "../crib/cribSnapshot";
import { useCribRunner } from "../crib/runner/useCribRunner";
import { type CribState, useCrib } from "../crib/useCrib";
import { IsometricRtsDemo } from "../IsometricRtsDemo";
import { MeadowNotice } from "../MeadowBackdrop/MeadowBackdrop";

const notices: Readonly<Record<Exclude<CribState["kind"], "open">, string>> = {
  opening: "Opening your crib…",
  failed: "Your crib couldn't be opened. Check your connection, then refresh to try again.",
  empty: "Nobody lives in this crib yet.",
};

/** Reports a write the crib turned down, which leaves the meadow as it was. */
function reportFailedWrite(error: unknown) {
  console.error("A change to the crib didn't save.", error);
}

/**
 * Opens the signed-in person's crib before the meadow shows it, so the stage
 * only ever draws a crib Firestore has reported.
 */
export function CribGate({ cribs }: { cribs: CribStore }) {
  const { account } = useSignedIn();
  const state = useCrib(cribs, account);

  if (state.kind !== "open") {
    return <MeadowNotice>{notices[state.kind]}</MeadowNotice>;
  }

  return <OpenMeadow account={account} crib={state.crib} cribs={cribs} />;
}

type OpenMeadowProps = {
  account: Account;
  crib: InhabitedCrib;
  cribs: CribStore;
};

/**
 * The meadow over an open crib, writing every change back for everyone in it
 * to see. While it is open, this tab is one of the computers running the crib.
 */
function OpenMeadow({ account, crib, cribs }: OpenMeadowProps) {
  const { cribId } = crib;
  const { uid } = account;

  useCribRunner(cribs, crib, account);
  const writes = useMemo(
    (): Omit<OpenCrib, "crib"> => ({
      setClock: (clock) => {
        cribs.setClock(cribId, clock).catch(reportFailedWrite);
      },
      editPlan: (action) => cribs.editPlan(cribId, uid, action),
    }),
    [cribs, cribId, uid],
  );

  return <IsometricRtsDemo crib={crib} {...writes} />;
}
