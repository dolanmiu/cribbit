import { useEffect, useState } from "react";

import type { RunningCrib } from "@punktown/crib";

import type { PopupBackend } from "../../popupBackend";

/** What the popup last heard of a crib, marked with which crib it was. */
type Heard =
  | { readonly cribId: string; readonly kind: "open"; readonly crib: RunningCrib }
  | { readonly cribId: string; readonly kind: "failed" };

/**
 * The crib as it stands, live, while the popup is open, or how far it got:
 * `"loading"` until it first arrives, `"failed"` if it can't be read. What
 * was heard of another crib reads as loading, so a switch never shows the
 * last crib's critters under the new one's name.
 */
export const useWatchedCrib = (
  backend: PopupBackend,
  cribId: string,
): RunningCrib | "loading" | "failed" => {
  const [heard, setHeard] = useState<Heard | null>(null);

  useEffect(
    () =>
      backend.watchCrib(
        cribId,
        (crib) => setHeard({ cribId, kind: "open", crib }),
        () => setHeard({ cribId, kind: "failed" }),
      ),
    [backend, cribId],
  );

  if (heard === null || heard.cribId !== cribId) {
    return "loading";
  }

  return heard.kind === "open" ? heard.crib : "failed";
};
