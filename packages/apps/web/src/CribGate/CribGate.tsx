import { useMemo } from "react";

import { useSignedIn } from "../account/AccountContext";
import type { CribStore, InhabitedCrib, OpenCrib } from "../crib/cribSnapshot";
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

  return <OpenMeadow crib={state.crib} cribs={cribs} uid={account.uid} />;
}

type OpenMeadowProps = {
  crib: InhabitedCrib;
  cribs: CribStore;
  uid: string;
};

/** The meadow over an open crib, writing every change back for everyone in it to see. */
function OpenMeadow({ crib, cribs, uid }: OpenMeadowProps) {
  const { cribId } = crib;
  const writes = useMemo(
    (): Omit<OpenCrib, "crib"> => ({
      setClock: (clock, needs) => {
        cribs.setClock(cribId, clock, needs).catch(reportFailedWrite);
      },
      editPlan: (action) => cribs.editPlan(cribId, uid, action),
    }),
    [cribs, cribId, uid],
  );

  return <IsometricRtsDemo crib={crib} {...writes} />;
}
