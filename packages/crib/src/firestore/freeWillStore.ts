import {
  collection,
  doc,
  type Firestore,
  onSnapshot,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
  runTransaction,
  serverTimestamp,
  type WithFieldValue,
} from "firebase/firestore";

import { cribChildPath, type FreeWillDocument } from "@punktown/models";

import {
  changeFreeWill,
  type FreeWillChange,
  type StoredFreeWill,
  usualFreeWill,
} from "../freeWill/freeWill";

/** What every critter somebody has said something of may do with its own time. */
export const freeWillsOf = (docs: readonly QueryDocumentSnapshot[]): StoredFreeWill[] =>
  docs.map((each) => {
    const { dailyLimit, calls, callsUntilMs, lately, writtenBy } = each.data() as FreeWillDocument;

    return { critterId: each.id, dailyLimit, calls, callsUntilMs, lately, writtenBy };
  });

/** Reading and changing what each critter in a crib does with its own time. */
export type FreeWillStore = {
  /** Follows every critter's, reporting them now and whenever they change. Returns a stop. */
  watch(
    cribId: string,
    onChange: (freeWills: readonly StoredFreeWill[]) => void,
    onError: (error: Error) => void,
  ): () => void;
  /**
   * Changes a critter's, as `uid`, and says whether it could: a call past its
   * limit can't be made, however many runners try at once. One somebody else
   * wrote is started afresh, since a runner only goes by its own person's.
   */
  change(cribId: string, uid: string, critterId: string, change: FreeWillChange): Promise<boolean>;
};

/** Critters' free wills, over Firestore, for the web app that sets them and the runners that spend them. */
export const createFreeWillStore = (db: Firestore): FreeWillStore => ({
  watch(cribId, onChange, onError) {
    return onSnapshot(
      collection(db, cribChildPath(cribId, "freeWills")),
      (snapshot: QuerySnapshot) => onChange(freeWillsOf(snapshot.docs)),
      onError,
    );
  },
  change: (cribId, uid, critterId, change) =>
    runTransaction(db, async (transaction) => {
      const ref = doc(db, cribChildPath(cribId, "freeWills", critterId));
      const stored = (await transaction.get(ref)).data() as FreeWillDocument | undefined;
      const changed = changeFreeWill(stored?.writtenBy === uid ? stored : usualFreeWill, change);

      if (changed === null) {
        return false;
      }

      const { dailyLimit, calls, callsUntilMs, lately } = changed;
      const written: WithFieldValue<FreeWillDocument> = {
        dailyLimit,
        calls,
        callsUntilMs,
        lately,
        writtenBy: uid,
        writtenAt: serverTimestamp(),
      };

      transaction.set(ref, written);

      return true;
    }),
});
