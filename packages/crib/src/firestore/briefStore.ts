import {
  collection,
  deleteDoc,
  doc,
  type Firestore,
  getDoc,
  onSnapshot,
  type QuerySnapshot,
  serverTimestamp,
  setDoc,
  type WithFieldValue,
} from "firebase/firestore";

import { type BriefDocument, cribChildPath } from "@cribbit/models";

import type { StoredBrief } from "../briefs/briefs";

/** Who a critter is, as someone writes it. */
export type NewBrief = Pick<StoredBrief, "prompt" | "workstation">;

const briefOf = (critterId: string, data: BriefDocument): StoredBrief => {
  const { prompt, workstation, writtenBy } = data;

  return { critterId, prompt, workstation, writtenBy };
};

/** Reading and changing who each critter in a crib is. */
export type BriefStore = {
  /**
   * Who a critter is as it now stands, or `null` when nobody has said. Its
   * runner reads it as each task starts, rather than following it, so a task
   * never starts before it's heard.
   */
  read(cribId: string, critterId: string): Promise<StoredBrief | null>;
  /** Follows every critter's, reporting them now and whenever they change. Returns a stop. */
  watch(
    cribId: string,
    onChange: (briefs: readonly StoredBrief[]) => void,
    onError: (error: Error) => void,
  ): () => void;
  /** Says who a critter is, as `uid`, in place of whatever was said before. */
  write(cribId: string, uid: string, critterId: string, brief: NewBrief): Promise<void>;
  /** Takes back who a critter is, leaving its agent as it comes. */
  clear(cribId: string, critterId: string): Promise<void>;
};

/** Who each critter is, over Firestore, for the web app that writes it and the runners that follow it. */
export const createBriefStore = (db: Firestore): BriefStore => {
  const ref = (cribId: string, critterId: string) =>
    doc(db, cribChildPath(cribId, "briefs", critterId));

  return {
    async read(cribId, critterId) {
      const stored = (await getDoc(ref(cribId, critterId))).data() as BriefDocument | undefined;

      return stored === undefined ? null : briefOf(critterId, stored);
    },
    watch(cribId, onChange, onError) {
      return onSnapshot(
        collection(db, cribChildPath(cribId, "briefs")),
        (snapshot: QuerySnapshot) =>
          onChange(snapshot.docs.map((each) => briefOf(each.id, each.data() as BriefDocument))),
        onError,
      );
    },
    async write(cribId, uid, critterId, { prompt, workstation }) {
      const written: WithFieldValue<BriefDocument> = {
        prompt,
        workstation,
        writtenBy: uid,
        writtenAt: serverTimestamp(),
      };

      await setDoc(ref(cribId, critterId), written);
    },
    async clear(cribId, critterId) {
      await deleteDoc(ref(cribId, critterId));
    },
  };
};
