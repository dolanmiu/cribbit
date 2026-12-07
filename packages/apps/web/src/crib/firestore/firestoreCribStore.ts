import {
  collection,
  collectionGroup,
  doc,
  type DocumentSnapshot,
  type Firestore,
  getDocs,
  limit,
  onSnapshot,
  query,
  type QuerySnapshot,
  runTransaction,
  serverTimestamp,
  where,
  writeBatch,
} from "firebase/firestore";

import {
  collections,
  cribChildPath,
  type CribDocument,
  cribPath,
  type CritterDocument,
  mainPlanId,
  type PlanDocument,
  type TaskDocument,
} from "@cribbit/models";

import type { Account } from "../../account/account";
import { type BuildPlan, emptyPlan } from "../../building/plan/buildPlan";
import type { CribSnapshot, CribStore, QueuedTask, StoredCritter } from "../cribSnapshot";
import { rebaseEdit } from "../planEdits";
import { foundCrib } from "./founding";

/**
 * Pending server timestamps read as the local clock's best guess, so a clock
 * someone has just set runs on at once rather than waiting for the server.
 */
const estimate = { serverTimestamps: "estimate" } as const;

function planOf(stored: PlanDocument | undefined): BuildPlan {
  return stored === undefined
    ? emptyPlan
    : {
        nodes: stored.nodes,
        walls: stored.walls,
        openings: stored.openings,
        nextId: stored.nextId,
      };
}

function critterOf(snapshot: DocumentSnapshot): StoredCritter {
  const { name, species, status, needs } = snapshot.data() as CritterDocument;

  return { id: snapshot.id, name, species, status, needs };
}

function taskOf(snapshot: DocumentSnapshot): QueuedTask {
  const { critterId, title, state, order } = snapshot.data() as TaskDocument;

  return { id: snapshot.id, critterId, title, state, order };
}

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

    // Four listeners feed one snapshot, which is held back until each has
    // reported once so the meadow never opens half-loaded.
    watch(cribId, onChange, onError) {
      const parts: { -readonly [Key in keyof CribSnapshot]?: CribSnapshot[Key] } = { cribId };
      const emit = () => {
        const { clock, critters, tasks, plan } = parts;

        if (clock && critters && tasks && plan) {
          onChange({ cribId, clock, critters, tasks, plan });
        }
      };
      const onCrib = (snapshot: DocumentSnapshot) => {
        const crib = snapshot.data(estimate) as CribDocument | undefined;

        if (crib === undefined) {
          onError(new Error("This crib no longer exists."));
          return;
        }

        const { minute, speed, setAt } = crib.clock;
        parts.clock = { minute, speed, setAtMs: setAt.toMillis() };
        emit();
      };
      const onCritters = (snapshot: QuerySnapshot) => {
        parts.critters = snapshot.docs.map(critterOf).sort((a, b) => a.name.localeCompare(b.name));
        emit();
      };
      const onTasks = (snapshot: QuerySnapshot) => {
        parts.tasks = snapshot.docs.map(taskOf);
        emit();
      };
      const onPlan = (snapshot: DocumentSnapshot) => {
        parts.plan = planOf(snapshot.data() as PlanDocument | undefined);
        emit();
      };
      const stops = [
        onSnapshot(doc(db, cribPath(cribId)), onCrib, onError),
        onSnapshot(collection(db, cribChildPath(cribId, "critters")), onCritters, onError),
        onSnapshot(collection(db, cribChildPath(cribId, "tasks")), onTasks, onError),
        onSnapshot(doc(db, cribChildPath(cribId, "plans", mainPlanId)), onPlan, onError),
      ];

      return () => stops.forEach((stop) => stop());
    },

    async setClock(cribId, clock, needs) {
      const batch = writeBatch(db);

      batch.update(doc(db, cribPath(cribId)), { clock: { ...clock, setAt: serverTimestamp() } });
      for (const [id, stored] of Object.entries(needs)) {
        batch.update(doc(db, cribChildPath(cribId, "critters", id)), { needs: stored });
      }
      await batch.commit();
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
  };
}
