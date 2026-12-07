import { useState } from "react";

import type { StoredNeeds } from "@cribbit/models";

import { emptyPlan } from "../building/plan/buildPlan";
import { sampleCritters } from "../critters/sampleCritters";
import { openingMinute } from "../meadowLife/meadowLife";
import type { CribSnapshot, InhabitedCrib, SetClock, SharedClock } from "./cribSnapshot";

/** The sample household as a stored crib, its clock set just now. */
export function sampleCrib(): InhabitedCrib {
  const [first, ...rest] = sampleCritters.map((critter) => ({
    id: critter.id,
    name: critter.name,
    species: critter.species,
    status: critter.status,
    needs: { ...critter.needs, minute: openingMinute },
  }));

  return {
    cribId: "crib-1",
    clock: { minute: openingMinute, speed: "play", setAtMs: Date.now() },
    critters: [first, ...rest],
    tasks: sampleCritters.map((critter, order) => ({
      id: `${critter.id}-task`,
      critterId: critter.id,
      title: critter.task,
      state: critter.status === "complete" ? "done" : "active",
      order,
    })),
    plan: emptyPlan,
  };
}

/**
 * Applies a clock write straight back to the crib, as Firestore's listener
 * would. A critter the write left out keeps the needs it had.
 */
export function applyClock<Crib extends CribSnapshot>(
  crib: Crib,
  clock: Omit<SharedClock, "setAtMs">,
  needs: Readonly<Record<string, StoredNeeds>>,
): Crib {
  const critters = crib.critters.map((critter) => ({
    ...critter,
    needs: needs[critter.id] ?? critter.needs,
  }));

  // Mapping keeps every critter, so an inhabited crib stays inhabited.
  return { ...crib, clock: { ...clock, setAtMs: Date.now() }, critters } as Crib;
}

/** A sample crib held in state, whose clock writes land at once. */
export function useSampleCrib(): { crib: InhabitedCrib; setClock: SetClock } {
  const [crib, setCrib] = useState(sampleCrib);

  return {
    crib,
    setClock: (clock, needs) => setCrib((current) => applyClock(current, clock, needs)),
  };
}
