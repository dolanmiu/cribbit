import { doc, type Firestore, runTransaction, serverTimestamp } from "firebase/firestore";

import { homePlanOf } from "@punktown/crib/firestore";
import type { HomePlan } from "@punktown/crib/ground";
import { cribChildPath, mainPlanId, type PlanDocument } from "@punktown/models";

import { actOnHome, type HomeAction } from "../../building/homeAction";
import { applied, changeBetween, type HomeChange } from "../../building/homeChange";

/**
 * The writes to a crib's build plan. The plan is one document, so each runs
 * as a transaction over the whole of it, made on the plan as it is stored now,
 * which other players may have moved on.
 */
export const createPlanWrites = (db: Firestore) => {
  const planRef = (cribId: string) => doc(db, cribChildPath(cribId, "plans", mainPlanId));

  /** Reads the stored plan, and writes what `change` makes of it as `uid`. */
  const rewrite = <Result>(
    cribId: string,
    uid: string,
    change: (stored: HomePlan) => { readonly home: HomePlan | null; readonly result: Result },
  ): Promise<Result> =>
    runTransaction(db, async (transaction) => {
      const ref = planRef(cribId);
      const stored = homePlanOf((await transaction.get(ref)).data() as PlanDocument | undefined);
      const { home, result } = change(stored);

      if (home !== null) {
        const { land, blocks, paths } = home.town;
        const { nodes, walls, openings, nextId } = home.drawn;

        transaction.set(ref, {
          land,
          blocks,
          paths,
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
     * Makes one stroke of building, and says what it changed, so the player
     * can undo it. It's written even when nothing in it fits any more, so the
     * plan comes back to the player who tried it and their screen drops what
     * was refused.
     */
    edit: (cribId: string, uid: string, action: HomeAction): Promise<HomeChange> =>
      rewrite(cribId, uid, (before) => {
        const after = actOnHome(before, action);

        return { home: after, result: changeBetween(before, after) };
      }),

    /**
     * Makes a change again, or takes one back, as undo and redo do, wherever
     * the stored plan is still as the change found it: what someone else has
     * built since is left alone. Says whether any of it was made.
     */
    restore: (cribId: string, uid: string, change: HomeChange): Promise<boolean> =>
      rewrite(cribId, uid, (stored) => {
        const home = applied(stored, change);

        return home === stored ? { home: null, result: false } : { home, result: true };
      }),
  };
};
