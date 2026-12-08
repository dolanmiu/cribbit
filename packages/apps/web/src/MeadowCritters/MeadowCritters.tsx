import { memo, useMemo } from "react";

import type { StoredCritter } from "@cribbit/crib";

import { navBlockers } from "../building/navigation/navBlockers";
import type { BuildPlan } from "../building/plan/buildPlan";
import { critterPlaces } from "../critters/places/critterPlaces";
import { groundBlockers } from "../critters/walking/meadowGrounds";
import { Desk } from "./Desk/Desk";
import { usePrefersReducedMotion } from "./usePrefersReducedMotion";
import { WalkingCritter } from "./WalkingCritter/WalkingCritter";

type MeadowCrittersProps = {
  readonly critters: readonly StoredCritter[];
  /** The walls they walk around, as well as the cottage and their desks. */
  readonly plan: BuildPlan;
};

/**
 * The household out in the meadow, each critter with a desk in the work yard.
 * Where a critter goes follows from its status alone (`critterPlaces`): it
 * walks to its desk while its agent works, comes to you when it needs you, and
 * rests in the garden once it's done. So every player sees the same meadow,
 * and nothing is written as a critter walks.
 */
export const MeadowCritters = memo(function MeadowCritters({
  critters,
  plan,
}: MeadowCrittersProps) {
  const household = critters.length;
  const blockers = useMemo(
    () => [...navBlockers(plan), ...groundBlockers(household)],
    [plan, household],
  );
  const places = critterPlaces(critters);
  const still = usePrefersReducedMotion();

  return (
    <group name="critters">
      {critters.map((_, slot) => (
        <Desk key={`desk ${slot}`} slot={slot} />
      ))}
      {critters.map((critter, slot) => (
        <WalkingCritter
          blockers={blockers}
          key={critter.id}
          placed={places[slot]}
          species={critter.species}
          still={still}
        />
      ))}
    </group>
  );
});
