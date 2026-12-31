import { doc, type DocumentSnapshot, type Firestore, onSnapshot } from "firebase/firestore";

import { cribChildPath, mainPlanId, type PlanDocument } from "@punktown/models";

import { emptyPlan } from "../ground/plan/buildPlan";
import type { HomePlan } from "../ground/town/homePlan";
import { townOf } from "../ground/town/town";

/** What the household has built as it's stored, or nothing at all if no plan is stored yet. */
export const homePlanOf = (stored: PlanDocument | undefined): HomePlan => {
  return {
    town: townOf(stored),
    drawn:
      stored === undefined
        ? emptyPlan
        : {
            nodes: stored.nodes,
            walls: stored.walls,
            openings: stored.openings,
            nextId: stored.nextId,
          },
  };
};

/**
 * Follows what the household has built, for a runner with an agent, whose
 * critter walks over it and round it. Returns a stop.
 */
export const watchPlan = (
  db: Firestore,
  cribId: string,
  onChange: (home: HomePlan) => void,
  onError: (error: Error) => void,
): (() => void) => {
  return onSnapshot(
    doc(db, cribChildPath(cribId, "plans", mainPlanId)),
    (snapshot: DocumentSnapshot) =>
      onChange(homePlanOf(snapshot.data() as PlanDocument | undefined)),
    onError,
  );
};
