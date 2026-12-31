import { useEffect, useState } from "react";

import type { CribListing } from "@punktown/crib/firestore";

import type { PopupBackend } from "../popupBackend";

/** The cribs someone is in, and the one the popup shows, once both have loaded. */
export type CribChoice =
  | { readonly kind: "loading" }
  | { readonly kind: "failed" }
  | {
      readonly kind: "chosen";
      readonly cribs: readonly CribListing[];
      /** The crib shown, or `null` for someone in none yet. */
      readonly cribId: string | null;
    };

/**
 * Which of their cribs the popup shows: the one chosen last, if they're
 * still in it, or else the one they joined first. The choice is kept, since
 * the background counts the waiting critters of that crib on the toolbar.
 */
export const useChosenCrib = (backend: PopupBackend, uid: string) => {
  const [choice, setChoice] = useState<CribChoice>({ kind: "loading" });

  useEffect(() => {
    let current = true;

    Promise.all([backend.listCribs(uid), backend.chosenCrib()]).then(
      ([cribs, kept]) => {
        if (!current) {
          return;
        }

        const cribId = cribs.some((crib) => crib.cribId === kept)
          ? kept
          : (cribs[0]?.cribId ?? null);

        setChoice({ kind: "chosen", cribs, cribId });

        // Losing the choice only means the next popup opens the first crib again.
        if (cribId !== null && cribId !== kept) {
          backend.chooseCrib(cribId).catch(() => undefined);
        }
      },
      () => current && setChoice({ kind: "failed" }),
    );

    return () => {
      current = false;
    };
  }, [backend, uid]);

  const choose = (cribId: string): void => {
    setChoice((was) => (was.kind === "chosen" ? { ...was, cribId } : was));
    backend.chooseCrib(cribId).catch(() => undefined);
  };

  return { choice, choose };
};
