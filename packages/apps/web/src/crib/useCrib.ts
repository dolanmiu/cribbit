import { useEffect, useState } from "react";

import type { Account } from "../account/account";
import { type InhabitedCrib, isInhabited } from "./cribSnapshot";
import type { CribStore } from "./cribStore";

/** Where opening a person's crib has got to. */
export type CribState =
  | { readonly kind: "opening" }
  | { readonly kind: "failed" }
  /** The crib is there but nobody lives in it, so there is nothing to show. */
  | { readonly kind: "empty" }
  /** They're no longer in the crib: its owner removed them, or they left it elsewhere. */
  | { readonly kind: "gone" }
  | { readonly kind: "open"; readonly crib: InhabitedCrib };

/**
 * Opens one of the signed-in person's cribs, `preferred` if they're still in
 * it, founding one on their first visit, and keeps it as Firestore last
 * reported it for as long as the meadow is open.
 *
 * Losing access to a crib looks like any other failure from the listeners, so
 * `isMember` asks whether they're still in it, to tell being removed from a
 * dropped connection.
 */
export const useCrib = (
  cribs: CribStore,
  account: Account,
  preferred: string | null,
  isMember: (cribId: string) => Promise<boolean>,
): CribState => {
  const [state, setState] = useState<CribState>({ kind: "opening" });

  useEffect(() => {
    let closed = false;
    let stopWatching = () => {};
    const show = (next: CribState) => {
      if (!closed) {
        setState(next);
      }
    };
    const fail = () => show({ kind: "failed" });
    let asked = false;
    // Every listener fails at once when access goes, so ask only the first time.
    const lost = (cribId: string) => {
      if (asked) {
        return;
      }

      asked = true;
      stopWatching();
      isMember(cribId).then((member) => show(member ? { kind: "failed" } : { kind: "gone" }), fail);
    };

    cribs.openCrib(account, preferred).then((cribId) => {
      if (closed) {
        return;
      }

      stopWatching = cribs.watch(
        cribId,
        (crib) => show(isInhabited(crib) ? { kind: "open", crib } : { kind: "empty" }),
        () => lost(cribId),
      );
    }, fail);

    return () => {
      closed = true;
      stopWatching();
    };
  }, [cribs, account, preferred, isMember]);

  return state;
};
