import {
  collectionGroup,
  doc,
  type DocumentSnapshot,
  type Firestore,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";

import type { RunningCrib } from "@cribbit/crib";
import { createRunnerWrites, watchRunningCrib } from "@cribbit/crib/firestore";
import {
  collections,
  cribChildPath,
  cribPath,
  mainPlanId,
  type PlanDocument,
} from "@cribbit/models";

import type { Account } from "../../account/account";
import type { BuildPlan } from "../../building/plan/buildPlan";
import type { CribStore } from "../cribSnapshot";
import { rebaseEdit } from "../planEdits";
import { foundCrib } from "./founding";
import { planOf } from "./readPlan";

/** The crib this person is a member of, if any. */
async function findCrib(db: Firestore, uid: string): Promise<string | null> {
  const memberships = await getDocs(
    query(collectionGroup(db, collections.members), where("uid", "==", uid), limit(1)),
  );
  const [membership] = memberships.docs;

  // A membership lives at cribs/{cribId}/members/{uid}.
  return membership === undefined ? null : membership.ref.path.split("/")[1];
}

/** Writes a new crib and everything in it as one batch, so it is never half-founded. */
async function foundCribAt(db: Firestore, cribId: string, account: Account): Promise<void> {
  const founding = foundCrib(account);
  const batch = writeBatch(db);

  batch.set(doc(db, cribPath(cribId)), founding.crib);
  batch.set(doc(db, cribChildPath(cribId, "members", account.uid)), founding.membership);
  batch.set(doc(db, cribChildPath(cribId, "plans", mainPlanId)), founding.plan);
  for (const [id, critter] of Object.entries(founding.critters)) {
    batch.set(doc(db, cribChildPath(cribId, "critters", id)), critter);
  }
  for (const [id, task] of Object.entries(founding.tasks)) {
    batch.set(doc(db, cribChildPath(cribId, "tasks", id)), task);
  }
  await batch.commit();
}

/**
 * Cribs in Firestore. The documents' shapes come from `@cribbit/models`, and
 * the rules refuse any write that strays from them, so what is read back is
 * trusted to have that shape.
 */
export function createFirestoreCribStore(db: Firestore): CribStore {
  return {
    async openCrib(account) {
      const cribId = await findCrib(db, account.uid);

      if (cribId !== null) {
        return cribId;
      }

      // Everyone's first crib is founded at their own uid, so two tabs (or a
      // remounted effect) racing to found it make the same documents. The rules
      // refuse the second founding outright, and its tab opens the first's crib.
      try {
        await foundCribAt(db, account.uid, account);
      } catch (error) {
        const founded = await findCrib(db, account.uid);

        if (founded === null) {
          throw error;
        }

        return founded;
      }

      return account.uid;
    },

    // The crib as runners see it, and its plan, are held back until both have
    // reported once, so the meadow never opens half-loaded.
    watch(cribId, onChange, onError) {
      let running: RunningCrib | undefined;
      let plan: BuildPlan | undefined;
      const report = () => {
        if (running !== undefined && plan !== undefined) {
          onChange({ ...running, plan });
        }
      };
      const listeners = [
        watchRunningCrib(
          db,
          cribId,
          (crib) => {
            running = crib;
            report();
          },
          onError,
        ),
        onSnapshot(
          doc(db, cribChildPath(cribId, "plans", mainPlanId)),
          (snapshot: DocumentSnapshot) => {
            plan = planOf(snapshot.data() as PlanDocument | undefined);
            report();
          },
          onError,
        ),
      ];

      return () => listeners.forEach((stop) => stop());
    },

    // Setting the clock starts it counting from now, so it is kept as of now too.
    async setClock(cribId, { minute, speed }) {
      const now = serverTimestamp();

      await updateDoc(doc(db, cribPath(cribId)), {
        clock: { minute, speed, setAt: now, keptAt: now },
      });
    },

    async editPlan(cribId, uid, action) {
      const ref = doc(db, cribChildPath(cribId, "plans", mainPlanId));

      await runTransaction(db, async (transaction) => {
        const stored = planOf((await transaction.get(ref)).data() as PlanDocument | undefined);
        // Written even when the change no longer fits, so the plan comes back
        // to the player who tried it and their screen drops what was refused.
        const { nodes, walls, openings, nextId } = rebaseEdit(stored, action);

        transaction.set(ref, {
          nodes,
          walls,
          openings,
          nextId,
          updatedBy: uid,
          updatedAt: serverTimestamp(),
        });
      });
    },

    ...createRunnerWrites(db),
  };
}
