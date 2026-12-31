import {
  collection,
  doc,
  type Firestore,
  onSnapshot,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  type WithFieldValue,
} from "firebase/firestore";

import { type ConsultDocument, cribChildPath } from "@punktown/models";

import type { StoredConsult } from "../consults/consults";
import { estimate } from "./readCrib";

/** What one critter asks another. */
export type NewConsult = Pick<StoredConsult, "askId" | "from" | "to" | "question">;

/** What every critter in the crib last asked another. */
export const consultsOf = (docs: readonly QueryDocumentSnapshot[]): StoredConsult[] =>
  docs.map((snapshot) => {
    const { askId, from, to, question, answer, over, askedAt, updatedAt } = snapshot.data(
      estimate,
    ) as ConsultDocument;

    return {
      askId,
      from,
      to,
      question,
      answer,
      over,
      askedAtMs: askedAt.toMillis(),
      updatedAtMs: updatedAt.toMillis(),
    };
  });

/** Following, asking and answering what the crib's critters ask each other. */
export type ConsultStore = {
  /** Follows them all, reporting them now and whenever they change. Returns a stop. */
  watch(
    cribId: string,
    onChange: (consults: readonly StoredConsult[]) => void,
    onError: (error: Error) => void,
  ): () => void;
  /** Asks something as `uid`, who runs the critter asking, in place of whatever it asked last. */
  ask(cribId: string, uid: string, consult: NewConsult): Promise<void>;
  /** Answers `from`'s question for the critter asked, or with `null` says it can't. */
  answer(cribId: string, from: string, answer: string | null): Promise<void>;
  /** Stops `from` waiting on an answer to what it asked. */
  giveUp(cribId: string, from: string): Promise<void>;
};

/**
 * What critters ask each other, over Firestore, since the two may run on
 * different people's computers: the asker's runner puts the question, and
 * whichever runs the critter asked has its agent answer.
 */
export const createConsultStore = (db: Firestore): ConsultStore => {
  const askedBy = (cribId: string, from: string) =>
    doc(db, cribChildPath(cribId, "consults", from));

  return {
    watch(cribId, onChange, onError) {
      return onSnapshot(
        collection(db, cribChildPath(cribId, "consults")),
        (snapshot: QuerySnapshot) => onChange(consultsOf(snapshot.docs)),
        onError,
      );
    },
    async ask(cribId, uid, { askId, from, to, question }) {
      const asked: WithFieldValue<ConsultDocument> = {
        askId,
        from,
        to,
        question,
        answer: null,
        over: false,
        askedBy: uid,
        askedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      await setDoc(askedBy(cribId, from), asked);
    },
    async answer(cribId, from, answer) {
      await updateDoc(askedBy(cribId, from), { answer, over: true, updatedAt: serverTimestamp() });
    },
    async giveUp(cribId, from) {
      await updateDoc(askedBy(cribId, from), { over: true, updatedAt: serverTimestamp() });
    },
  };
};
