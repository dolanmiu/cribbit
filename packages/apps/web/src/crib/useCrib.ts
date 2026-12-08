import { useEffect, useState } from "react";

import type { Account } from "../account/account";
import { type CribStore, type InhabitedCrib, isInhabited } from "./cribSnapshot";

/** Where opening a person's crib has got to. */
export type CribState =
  | { readonly kind: "opening" }
  | { readonly kind: "failed" }
  /** The crib is there but nobody lives in it, so there is nothing to show. */
  | { readonly kind: "empty" }
  | { readonly kind: "open"; readonly crib: InhabitedCrib };

/**
 * Opens the signed-in person's crib, founding one on their first visit, and
 * keeps it as Firestore last reported it for as long as the meadow is open.
 */
export const useCrib = (cribs: CribStore, account: Account): CribState => {
  const [state, setState] = useState<CribState>({ kind: "opening" });

  useEffect(() => {
    let closed = false;
    let stopWatching = () => {};
    const fail = () => {
      if (!closed) {
        setState({ kind: "failed" });
      }
    };

    cribs.openCrib(account).then((cribId) => {
      if (closed) {
        return;
      }

      stopWatching = cribs.watch(
        cribId,
        (crib) => setState(isInhabited(crib) ? { kind: "open", crib } : { kind: "empty" }),
        fail,
      );
    }, fail);

    return () => {
      closed = true;
      stopWatching();
    };
  }, [cribs, account]);

  return state;
};
