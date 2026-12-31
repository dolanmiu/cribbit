import {
  collection,
  doc,
  type Firestore,
  getDoc,
  onSnapshot,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
  runTransaction,
  serverTimestamp,
  setDoc,
  type WithFieldValue,
} from "firebase/firestore";

import { cribChildPath, type MemoryDocument, type SheetDocument } from "@punktown/models";

import { filedMemoryId, type StoredMemory } from "../memories/memories";
import { estimate } from "./readCrib";

const memoryOf = (critterId: string, data: MemoryDocument): StoredMemory => ({
  critterId,
  text: data.text,
  writtenBy: data.writtenBy,
  writtenAtMs: data.writtenAt.toMillis(),
});

/** What every critter that has been given anything to remember does. */
export const memoriesOf = (docs: readonly QueryDocumentSnapshot[]): StoredMemory[] =>
  docs.map((each) => memoryOf(each.id, each.data(estimate) as MemoryDocument));

/** Reading and changing what each critter in a crib remembers. */
export type MemoryStore = {
  /** What a critter remembers as it now stands, or `null` when it never has anything. */
  read(cribId: string, critterId: string): Promise<StoredMemory | null>;
  /** Follows every critter's, reporting them now and whenever they change. Returns a stop. */
  watch(
    cribId: string,
    onChange: (memories: readonly StoredMemory[]) => void,
    onError: (error: Error) => void,
  ): () => void;
  /** Has a critter remember `text` and nothing else, as `uid`; blank wipes it. */
  write(cribId: string, uid: string, critterId: string, text: string): Promise<void>;
  /**
   * Moves a memory `uid`'s critter kept in a filing cabinet, as every one was
   * before critters had their own, out of it. It does nothing with no such
   * note, one somebody else wrote, or once the critter has its own.
   */
  unfile(cribId: string, uid: string, critterId: string): Promise<void>;
};

/** What each critter remembers, over Firestore, for its agent's tools and the web app that shows it. */
export const createMemoryStore = (db: Firestore): MemoryStore => {
  const ref = (cribId: string, critterId: string) =>
    doc(db, cribChildPath(cribId, "memories", critterId));
  const written = (uid: string, text: string): WithFieldValue<MemoryDocument> => ({
    text,
    writtenBy: uid,
    writtenAt: serverTimestamp(),
  });

  return {
    async read(cribId, critterId) {
      const stored = (await getDoc(ref(cribId, critterId))).data(estimate) as
        | MemoryDocument
        | undefined;

      return stored === undefined ? null : memoryOf(critterId, stored);
    },
    watch(cribId, onChange, onError) {
      return onSnapshot(
        collection(db, cribChildPath(cribId, "memories")),
        (snapshot: QuerySnapshot) => onChange(memoriesOf(snapshot.docs)),
        onError,
      );
    },
    async write(cribId, uid, critterId, text) {
      await setDoc(ref(cribId, critterId), written(uid, text));
    },
    unfile(cribId, uid, critterId) {
      const filed = doc(db, cribChildPath(cribId, "sheets", filedMemoryId(critterId)));

      return runTransaction(db, async (transaction) => {
        const [own, note] = await Promise.all([
          transaction.get(ref(cribId, critterId)),
          transaction.get(filed),
        ]);
        const kept = note.data() as SheetDocument | undefined;

        if (own.data() === undefined && kept?.writtenBy === uid) {
          transaction.set(ref(cribId, critterId), written(uid, kept.text));
          transaction.delete(filed);
        }
      });
    },
  };
};
