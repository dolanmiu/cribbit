import {
  deleteDoc,
  doc,
  type DocumentSnapshot,
  type Firestore,
  onSnapshot,
  type QueryDocumentSnapshot,
  runTransaction,
  serverTimestamp,
  setDoc,
  type WithFieldValue,
} from "firebase/firestore";

import {
  cribChildPath,
  type HireAnswer,
  type HireDocument,
  hireDocumentId,
} from "@punktown/models";

import { answerOf, type HireSide, hireStanding, type StoredHire } from "../hires/hires";
import { estimate } from "./readCrib";

/** Who would work for whom, and at what. */
export type NewHire = Pick<StoredHire, "offerId" | "manager" | "hired" | "job"> & {
  /** What the manager says to it already, when it's the one making the offer; left out to ask it. */
  readonly managerAnswer?: HireAnswer;
};

/** A hire as stored, or `null` when the two have none between them. */
const hireIn = (snapshot: DocumentSnapshot): StoredHire | null =>
  hiresOf([snapshot].filter((found) => found.exists())).at(0) ?? null;

/** Every hire in the crib, and every offer of one. */
export const hiresOf = (docs: readonly QueryDocumentSnapshot[]): StoredHire[] =>
  docs.map((snapshot) => {
    const { offerId, manager, hired, job, managerAnswer, hiredAnswer, offeredAt } = snapshot.data(
      estimate,
    ) as HireDocument;

    return {
      offerId,
      manager,
      hired,
      job,
      managerAnswer,
      hiredAnswer,
      offeredAtMs: offeredAt.toMillis(),
    };
  });

/** Offering, answering and ending who works for whom. Hires are read with the rest of the crib. */
export type HireStore = {
  /** Follows what comes of one pair's hire, reporting it now and whenever it changes. Returns a stop. */
  watch(
    cribId: string,
    manager: string,
    hired: string,
    onChange: (hire: StoredHire | null) => void,
    onError: (error: Error) => void,
  ): () => void;
  /** Offers `hire` as `uid`, in place of the last one between the two. */
  offer(cribId: string, uid: string, hire: NewHire): Promise<void>;
  /**
   * Says what `side` makes of the offer, for whoever runs that critter, and
   * whether it was said: an offer changed or settled since isn't the one it
   * was thinking about.
   */
  answer(cribId: string, hire: StoredHire, side: HireSide, answer: HireAnswer): Promise<boolean>;
  /** Ends a hire, or takes an offer back. */
  end(cribId: string, manager: string, hired: string): Promise<void>;
};

/**
 * Who works for whom, over Firestore, since a manager and its team may run on
 * different people's computers: each side's runner has its own critter's
 * agent answer.
 */
export const createHireStore = (db: Firestore): HireStore => {
  const between = (cribId: string, manager: string, hired: string) =>
    doc(db, cribChildPath(cribId, "hires", hireDocumentId(manager, hired)));

  return {
    watch: (cribId, manager, hired, onChange, onError) =>
      onSnapshot(
        between(cribId, manager, hired),
        (snapshot: DocumentSnapshot) => onChange(hireIn(snapshot)),
        onError,
      ),
    async offer(cribId, uid, { offerId, manager, hired, job, managerAnswer = null }) {
      const offered: WithFieldValue<HireDocument> = {
        offerId,
        manager,
        hired,
        job,
        managerAnswer,
        hiredAnswer: null,
        offeredBy: uid,
        offeredAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      await setDoc(between(cribId, manager, hired), offered);
    },
    answer: (cribId, { offerId, manager, hired }, side, answer) =>
      runTransaction(db, async (transaction) => {
        const ref = between(cribId, manager, hired);
        const now = hireIn(await transaction.get(ref));

        if (
          now === null ||
          now.offerId !== offerId ||
          hireStanding(now) !== "offered" ||
          answerOf(now, side) !== null
        ) {
          return false;
        }

        transaction.update(ref, {
          [side === "manager" ? "managerAnswer" : "hiredAnswer"]: answer,
          updatedAt: serverTimestamp(),
        });

        return true;
      }),
    end: (cribId, manager, hired) => deleteDoc(between(cribId, manager, hired)),
  };
};
