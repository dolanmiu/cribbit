import {
  collection,
  doc,
  type Firestore,
  getDocs,
  onSnapshot,
  query,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
  serverTimestamp,
  setDoc,
  where,
} from "firebase/firestore";

import { cribChildPath, type KeepsakeDocument, type TaskDocument } from "@punktown/models";

import { estimate } from "./readCrib";

/** Something lasting a critter's agent left, as every reader sees it. */
export type StoredKeepsake = Omit<KeepsakeDocument, "leftBy" | "leftAt"> & {
  readonly id: string;
  /** When it was left, by the server's clock (estimated until the server has stamped it). */
  readonly leftAtMs: number;
};

/** A keepsake as an agent leaves it. */
export type NewKeepsake = Omit<StoredKeepsake, "leftAtMs">;

/** The task a critter's agent is working on now, which is what a keepsake it leaves came out of. */
export type TaskInHand = { readonly id: string; readonly title: string };

/**
 * Every keepsake left in the crib, oldest first, so every reader lists them
 * alike and the newest are at the end.
 */
export const keepsakesOf = (docs: readonly QueryDocumentSnapshot[]): StoredKeepsake[] => {
  return docs
    .map((snapshot) => {
      const data = snapshot.data(estimate) as KeepsakeDocument;

      return {
        id: snapshot.id,
        taskId: data.taskId,
        critterId: data.critterId,
        title: data.title,
        place: data.place,
        where: data.where,
        leftAtMs: data.leftAt.toMillis(),
      };
    })
    .sort((a, b) => a.leftAtMs - b.leftAtMs || (a.id < b.id ? -1 : 1));
};

/** Reading and leaving what finished work made in the world outside the crib. */
export type KeepsakeStore = {
  /** Every keepsake in the crib, read once. */
  read(cribId: string): Promise<StoredKeepsake[]>;
  /** Follows the crib's keepsakes, reporting them now and whenever they change. Returns a stop. */
  watch(
    cribId: string,
    onChange: (keepsakes: readonly StoredKeepsake[]) => void,
    onError: (error: Error) => void,
  ): () => void;
  /** Leaves a keepsake as `uid`, who runs the agent that made it. */
  leave(cribId: string, uid: string, keepsake: NewKeepsake): Promise<void>;
  /** The task `critterId`'s agent has in hand, or `null` when it's working on none. */
  taskInHand(cribId: string, critterId: string): Promise<TaskInHand | null>;
};

/**
 * Keepsakes over Firestore, for the web app, which shows them in the garden,
 * and the terminal's MCP server, through which an agent leaves them.
 */
export const createKeepsakeStore = (db: Firestore): KeepsakeStore => {
  const keepsakes = (cribId: string) => collection(db, cribChildPath(cribId, "keepsakes"));

  return {
    async read(cribId) {
      return keepsakesOf((await getDocs(keepsakes(cribId))).docs);
    },
    watch(cribId, onChange, onError) {
      return onSnapshot(
        keepsakes(cribId),
        (snapshot: QuerySnapshot) => onChange(keepsakesOf(snapshot.docs)),
        onError,
      );
    },
    async leave(cribId, uid, { id, ...keepsake }) {
      await setDoc(doc(db, cribChildPath(cribId, "keepsakes", id)), {
        ...keepsake,
        leftBy: uid,
        leftAt: serverTimestamp(),
      });
    },
    async taskInHand(cribId, critterId) {
      const { docs } = await getDocs(
        query(
          collection(db, cribChildPath(cribId, "tasks")),
          where("critterId", "==", critterId),
          where("state", "==", "active"),
        ),
      );
      const [task] = docs;

      return task === undefined
        ? null
        : { id: task.id, title: (task.data() as TaskDocument).title };
    },
  };
};
