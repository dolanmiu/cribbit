import { useCallback } from "react";

import type { HomePlan } from "@punktown/crib/ground";

import { inSightFrom } from "../building/pick/inSight";
import { heightAt, type Whereabouts } from "../MeadowCritters/whereabouts";
import type { useOrbitCamera } from "./useOrbitCamera";

/** How high up the middle of a critter is, near enough whichever kind it is. */
const critterMiddle = 0.3;

type CloseUpOptions = Pick<ReturnType<typeof useOrbitCamera>, "comeCloserTo"> & {
  /** What's built, which the view goes round rather than behind. */
  readonly home: HomePlan;
  readonly whereabouts: Whereabouts;
};

/**
 * Brings the view a little nearer to a critter, by its id, so choosing one
 * shows what it's up to. It goes to where the critter is now and leaves it to
 * walk on: a view that followed it about would take the meadow out of your
 * hands. A critter that isn't out in the meadow yet moves nothing.
 */
export const useCloseUp = ({ comeCloserTo, home, whereabouts }: CloseUpOptions) => {
  return useCallback(
    (critterId: string) => {
      const at = whereabouts.get(critterId);

      if (at !== undefined) {
        comeCloserTo(at, inSightFrom(home, at, heightAt(at) + (at.sunk ?? 0) + critterMiddle));
      }
    },
    [comeCloserTo, home, whereabouts],
  );
};
