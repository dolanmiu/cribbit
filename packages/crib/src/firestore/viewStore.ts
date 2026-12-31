import {
  collection,
  deleteDoc,
  doc,
  type Firestore,
  getDoc,
  onSnapshot,
  query,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type WithFieldValue,
  writeBatch,
} from "firebase/firestore";

import {
  cribChildPath,
  hookDocumentId,
  type ViewAskDocument,
  type ViewDocument,
  type ViewReadingDocument,
  viewSettings,
  type ViewTrouble,
} from "@punktown/models";

import {
  glanceHookOf,
  type NewView,
  type StoredView,
  type StoredViewAsk,
  type StoredViewReading,
} from "../views/storedView";
import { estimate } from "./readCrib";

/** What every piece in the crib shows from a service. */
export const viewsOf = (docs: readonly QueryDocumentSnapshot[]): StoredView[] =>
  docs.map((each) => {
    const { recipe, asked, critterId, builtBy, builtAt } = each.data(estimate) as ViewDocument;

    return {
      furnitureId: each.id,
      recipe,
      asked,
      critterId,
      builtBy,
      builtAtMs: builtAt.toMillis(),
    };
  });

const readingOf = (stored: ViewReadingDocument | undefined): StoredViewReading | null =>
  stored === undefined
    ? null
    : {
        blocks: stored.blocks,
        trouble: stored.trouble,
        problem: stored.problem,
        readAtMs: stored.readAt.toMillis(),
        triedAtMs: stored.triedAt.toMillis(),
        mendAskedAtMs: stored.mendAskedAt?.toMillis() ?? null,
      };

const askOf = (id: string, stored: ViewAskDocument): StoredViewAsk => ({
  id,
  furnitureId: stored.furnitureId,
  critterId: stored.critterId,
  older: stored.older,
  answer: stored.answer,
  problem: stored.problem,
  over: stored.over,
  askedAtMs: stored.askedAt.toMillis(),
});

/** A try at reading a view that didn't work. */
export type FailedTry = {
  readonly trouble: ViewTrouble;
  readonly problem: string;
  /** Whether its critter's agent has just been asked to mend it. */
  readonly mendAsked: boolean;
};

type Heard<Value> = (value: Value) => void;
type Stop = () => void;

/** Reading and writing what the crib's furniture shows from services. */
export type ViewStore = {
  /** Follows every view, reporting them now and whenever they change. */
  watch(cribId: string, onChange: Heard<readonly StoredView[]>, onError: Heard<Error>): Stop;
  /** Follows what one view last read, `null` before it ever has. */
  watchReading(
    cribId: string,
    furnitureId: string,
    onChange: Heard<StoredViewReading | null>,
    onError: Heard<Error>,
  ): Stop;
  readReading(cribId: string, furnitureId: string): Promise<StoredViewReading | null>;
  /** Shows a view on its piece with its first reading, in place of any it had. */
  show(cribId: string, uid: string, view: NewView, blocks: string): Promise<void>;
  /** Keeps a view's latest reading, which clears any trouble it was in. */
  keep(cribId: string, uid: string, view: NewView, blocks: string): Promise<void>;
  /** Says a view couldn't be read, leaving what it last read to go on showing. */
  fail(cribId: string, uid: string, view: NewView, failed: FailedTry): Promise<void>;
  /** Takes a view down, with what it had its piece show at a glance. */
  remove(cribId: string, view: Pick<StoredView, "furnitureId" | "recipe">): Promise<void>;
  /**
   * Asks the computer that reads `view` for an older page of its chat, or
   * with `null` to read it again now, and waits for it. Gives the page, or
   * fails saying why, as when no computer answers.
   */
  ask(
    cribId: string,
    uid: string,
    view: Pick<StoredView, "furnitureId" | "critterId">,
    older: string | null,
  ): Promise<string | null>;
  /** Follows what's been asked of the views a critter's computer reads. */
  watchAsks(
    cribId: string,
    critterId: string,
    onChange: Heard<readonly StoredViewAsk[]>,
    onError: Heard<Error>,
  ): Stop;
  answer(
    cribId: string,
    askId: string,
    answered: Pick<StoredViewAsk, "answer" | "problem">,
  ): Promise<void>;
  /** Clears away something asked that nobody is waiting on any more. */
  forget(cribId: string, askId: string): Promise<void>;
};

/** What pieces show from services, over Firestore: built and read by one computer, seen by all. */
export const createViewStore = (db: Firestore): ViewStore => {
  const viewRef = (cribId: string, id: string) => doc(db, cribChildPath(cribId, "views", id));
  const readingRef = (cribId: string, id: string) =>
    doc(db, cribChildPath(cribId, "viewReadings", id));
  const askRef = (cribId: string, id: string) => doc(db, cribChildPath(cribId, "viewAsks", id));
  const reading = (
    uid: string,
    { critterId }: NewView,
    blocks: string,
  ): WithFieldValue<ViewReadingDocument> => ({
    blocks,
    readAt: serverTimestamp(),
    triedAt: serverTimestamp(),
    trouble: null,
    problem: null,
    mendAskedAt: null,
    critterId,
    readBy: uid,
  });

  return {
    watch(cribId, onChange, onError) {
      return onSnapshot(
        collection(db, cribChildPath(cribId, "views")),
        (snapshot: QuerySnapshot) => onChange(viewsOf(snapshot.docs)),
        onError,
      );
    },
    watchReading(cribId, furnitureId, onChange, onError) {
      return onSnapshot(
        readingRef(cribId, furnitureId),
        (snapshot) =>
          onChange(readingOf(snapshot.data(estimate) as ViewReadingDocument | undefined)),
        onError,
      );
    },
    async readReading(cribId, furnitureId) {
      const stored = await getDoc(readingRef(cribId, furnitureId));

      return readingOf(stored.data(estimate) as ViewReadingDocument | undefined);
    },
    async show(cribId, uid, view, blocks) {
      const { furnitureId, recipe, asked, critterId } = view;
      const built: WithFieldValue<ViewDocument> = {
        recipe,
        asked,
        critterId,
        builtBy: uid,
        builtAt: serverTimestamp(),
      };
      const batch = writeBatch(db);

      batch.set(viewRef(cribId, furnitureId), built);
      batch.set(readingRef(cribId, furnitureId), reading(uid, view, blocks));
      await batch.commit();
    },
    async keep(cribId, uid, view, blocks) {
      await setDoc(readingRef(cribId, view.furnitureId), reading(uid, view, blocks));
    },
    async fail(cribId, uid, view, { trouble, problem, mendAsked }) {
      const failed: Partial<WithFieldValue<ViewReadingDocument>> = {
        trouble,
        problem,
        triedAt: serverTimestamp(),
        critterId: view.critterId,
        readBy: uid,
        ...(mendAsked ? { mendAskedAt: serverTimestamp() } : {}),
      };

      await updateDoc(readingRef(cribId, view.furnitureId), failed);
    },
    async remove(cribId, { furnitureId, recipe }) {
      const batch = writeBatch(db);
      const hook = glanceHookOf(recipe);

      batch.delete(viewRef(cribId, furnitureId));
      batch.delete(readingRef(cribId, furnitureId));

      if (hook !== null) {
        batch.delete(doc(db, cribChildPath(cribId, "hooks", hookDocumentId(furnitureId, hook))));
      }

      await batch.commit();
    },
    async ask(cribId, uid, { furnitureId, critterId }, older) {
      const ref = askRef(cribId, crypto.randomUUID());
      const asked: WithFieldValue<ViewAskDocument> = {
        furnitureId,
        critterId,
        older,
        answer: null,
        problem: null,
        over: false,
        askedBy: uid,
        askedAt: serverTimestamp(),
      };

      await setDoc(ref, asked);

      let stop: Stop = () => {};
      let timer: ReturnType<typeof setTimeout> | undefined;

      try {
        return await new Promise<string | null>((resolve, reject) => {
          timer = setTimeout(
            () => reject(new Error("The computer that reads this didn't answer. Try again later.")),
            viewSettings.answerSeconds * 1000,
          );
          stop = onSnapshot(
            ref,
            (snapshot) => {
              const now = snapshot.data(estimate) as ViewAskDocument | undefined;

              if (now?.over === true) {
                (now.problem === null ? resolve : () => reject(new Error(now.problem ?? "")))(
                  now.answer,
                );
              }
            },
            reject,
          );
        });
      } finally {
        clearTimeout(timer);
        stop();
        deleteDoc(ref).catch(() => {});
      }
    },
    watchAsks(cribId, critterId, onChange, onError) {
      return onSnapshot(
        query(
          collection(db, cribChildPath(cribId, "viewAsks")),
          where("critterId", "==", critterId),
        ),
        (snapshot: QuerySnapshot) =>
          onChange(
            snapshot.docs.map((each) => askOf(each.id, each.data(estimate) as ViewAskDocument)),
          ),
        onError,
      );
    },
    async answer(cribId, askId, { answer, problem }) {
      await updateDoc(askRef(cribId, askId), { answer, problem, over: true });
    },
    async forget(cribId, askId) {
      await deleteDoc(askRef(cribId, askId));
    },
  };
};
