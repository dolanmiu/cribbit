import {
  collection,
  doc,
  type DocumentReference,
  type Firestore,
  onSnapshot,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
  serverTimestamp,
  setDoc,
  type WithFieldValue,
} from "firebase/firestore";

import { cribChildPath, type TankDocument } from "@punktown/models";

import type { StoredTank, TankCare } from "../tanks/upkeep";

/** Which field of a tank's upkeep each care sets. */
const caredField: Readonly<Record<TankCare, "tendedAt" | "cleanedAt">> = {
  tend: "tendedAt",
  clean: "cleanedAt",
};

/** Every tank's upkeep in the crib, by the id of the piece it keeps, in id order. */
export const tanksOf = (docs: readonly QueryDocumentSnapshot[]): StoredTank[] => {
  return docs
    .map((snapshot) => {
      const { tendedAt, cleanedAt } = snapshot.data() as TankDocument;

      return { furnitureId: snapshot.id, tendedAt, cleanedAt };
    })
    .sort((a, b) => (a.furnitureId < b.furnitureId ? -1 : 1));
};

/** Where the upkeep of the tank `furnitureId` is kept. */
export const tankRef = (db: Firestore, cribId: string, furnitureId: string): DocumentReference => {
  return doc(db, cribChildPath(cribId, "tanks", furnitureId));
};

/**
 * A tank's upkeep as it's bought, tended and cleaned at `minute` by `uid`,
 * so it starts out well kept and falls from the moment it's put down.
 */
export const freshTank = (uid: string, minute: number): WithFieldValue<TankDocument> => {
  return { tendedAt: minute, cleanedAt: minute, keptBy: uid, keptAt: serverTimestamp() };
};

/** Following and keeping the crib's fish tanks and terrariums. */
export type TankStore = {
  /** Follows every tank's upkeep, reporting it now and whenever it changes. Returns a stop. */
  watch(
    cribId: string,
    onChange: (tanks: readonly StoredTank[]) => void,
    onError: (error: Error) => void,
  ): () => void;
  /**
   * Does `care` for the tank `furnitureId` at `minute`, as `uid`: writes
   * over that care's minute alone, so someone cleaning as another feeds
   * leaves the feeding be. A tank whose upkeep was never stored (`known` is
   * `null`) is set up fresh.
   */
  keep(
    cribId: string,
    uid: string,
    furnitureId: string,
    care: TankCare,
    minute: number,
    known: StoredTank | null,
  ): Promise<void>;
};

/** Tanks over Firestore, for the web app, where they're drawn, watched and kept. */
export const createTankStore = (db: Firestore): TankStore => {
  return {
    watch(cribId, onChange, onError) {
      return onSnapshot(
        collection(db, cribChildPath(cribId, "tanks")),
        (snapshot: QuerySnapshot) => onChange(tanksOf(snapshot.docs)),
        onError,
      );
    },
    async keep(cribId, uid, furnitureId, care, minute, known) {
      const ref = tankRef(db, cribId, furnitureId);

      await (known === null
        ? setDoc(ref, freshTank(uid, minute))
        : setDoc(
            ref,
            { [caredField[care]]: minute, keptBy: uid, keptAt: serverTimestamp() },
            { merge: true },
          ));
    },
  };
};
