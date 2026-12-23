import { doc, type Firestore, runTransaction, serverTimestamp } from "firebase/firestore";

import { planOf } from "@cribbit/crib/firestore";
import type { BuildPlan } from "@cribbit/crib/ground";
import { cribChildPath, mainPlanId, type PlanDocument } from "@cribbit/models";

import type { BuildAction } from "../../building/plan/buildPlanReducer";
import { type PlanChange, restoredOver, samePlan } from "../../building/plan/planHistory";
import { rebaseEdit } from "../planEdits";

/**
 * The writes to a crib's build plan. The plan is one document, so each runs
 * as a transaction over the whole of it, replayed on the plan as it is stored
 * now, which other players may have moved on.
 */
export const createPlanWrites = (db: Firestore) => {
  const planRef = (cribId: string) => doc(db, cribChildPath(cribId, "plans", mainPlanId));

  /** Reads the stored plan, and writes what `change` makes of it as `uid`. */
  const rewrite = <Result>(
    cribId: string,
    uid: string,
    change: (stored: BuildPlan) => { readonly plan: BuildPlan | null; readonly result: Result },
  ): Promise<Result> =>
    runTransaction(db, async (transaction) => {
      const ref = planRef(cribId);
      const stored = planOf((await transaction.get(ref)).data() as PlanDocument | undefined);
      const { plan, result } = change(stored);

      if (plan !== null) {
        const { nodes, walls, openings, nextId } = plan;

        transaction.set(ref, {
          nodes,
          walls,
          openings,
          nextId,
          updatedBy: uid,
          updatedAt: serverTimestamp(),
        });
      }

      return result;
    });

  return {
    /**
     * Replays one building gesture, and says what the plan was just before
     * and just after, so the player can undo it. It's written even when the
     * gesture no longer fits, so the plan comes back to the player who tried
     * it and their screen drops what was refused.
     */
    edit: (cribId: string, uid: string, action: BuildAction): Promise<PlanChange> =>
      rewrite(cribId, uid, (before) => {
        const after = rebaseEdit(before, action);

        return { plan: after, result: { before, after } };
      }),

    /**
     * Puts `to` back in place of `from`, as undo and redo do, but only while
     * the stored plan is still `from`: once someone else has built over it,
     * putting `to` back would take their work away too. Says whether it did.
     */
    restore: (cribId: string, uid: string, from: BuildPlan, to: BuildPlan): Promise<boolean> =>
      rewrite(cribId, uid, (stored) => {
        const stillThere = samePlan(stored, from);

        return { plan: stillThere ? restoredOver(to, stored) : null, result: stillThere };
      }),
  };
};
