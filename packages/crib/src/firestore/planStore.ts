import { doc, type DocumentSnapshot, type Firestore, onSnapshot } from "firebase/firestore";

import { cribChildPath, mainPlanId, type PlanDocument } from "@cribbit/models";

import { type BuildPlan, emptyPlan } from "../ground/plan/buildPlan";

/** The stored plan as walls to build on or walk round, or an empty plot if none is stored yet. */
export const planOf = (stored: PlanDocument | undefined): BuildPlan => {
  return stored === undefined
    ? emptyPlan
    : {
        nodes: stored.nodes,
        walls: stored.walls,
        openings: stored.openings,
        nextId: stored.nextId,
      };
};

/**
 * Follows what the household has built: for the web app, which draws it, and
 * for a runner with an agent, whose critter walks round it. Returns a stop.
 */
export const watchPlan = (
  db: Firestore,
  cribId: string,
  onChange: (plan: BuildPlan) => void,
  onError: (error: Error) => void,
): (() => void) => {
  return onSnapshot(
    doc(db, cribChildPath(cribId, "plans", mainPlanId)),
    (snapshot: DocumentSnapshot) => onChange(planOf(snapshot.data() as PlanDocument | undefined)),
    onError,
  );
};
