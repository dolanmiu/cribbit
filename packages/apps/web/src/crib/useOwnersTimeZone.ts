import { useEffect } from "react";

import { ownTimeZone, type RunningCrib } from "@cribbit/crib";

import type { CribStore } from "./cribSnapshot";

/**
 * Keeps the crib's daylight on its owner's own clock. While the owner has the
 * meadow open, it says which time zone they're in whenever the crib has
 * another, as after they've travelled, or none yet, as a crib made before
 * time zones does. Nobody else's meadow touches it.
 */
export const useOwnersTimeZone = (cribs: CribStore, crib: RunningCrib, uid: string): void => {
  const { cribId, ownerUid, timeZone } = crib;

  useEffect(() => {
    const own = ownTimeZone();

    if (uid === ownerUid && timeZone !== own) {
      cribs.setTimeZone(cribId, own).catch((error: unknown) => {
        console.error("The crib's time zone didn't save.", error);
      });
    }
  }, [cribs, cribId, ownerUid, timeZone, uid]);
};
