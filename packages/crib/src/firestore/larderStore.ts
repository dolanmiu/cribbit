import {
  collection,
  doc,
  type Firestore,
  increment,
  onSnapshot,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
  serverTimestamp,
  writeBatch,
} from "firebase/firestore";

import {
  cribChildPath,
  type GroceryKind,
  groceryPrices,
  isGrocery,
  type LarderDocument,
} from "@cribbit/models";

import { type Basket, basketLines, type Larder } from "../food/larder";
import { type Purse, purseChange, purseRef } from "./purse";

/**
 * How much of each grocery the crib has. A grocery this build doesn't sell,
 * ordered from a newer one, is left out rather than kept as something it isn't.
 */
export const larderOf = (docs: readonly QueryDocumentSnapshot[]): Larder => {
  return Object.fromEntries(
    docs
      .filter(({ id }) => isGrocery(id))
      .map((snapshot) => [snapshot.id, (snapshot.data() as LarderDocument).count]),
  ) as Larder;
};

/** What a delivery brought, a grocery at a time, and where it stopped short, if it did. */
export type Delivery = {
  readonly delivered: Basket;
  /** Why it stopped short, if it did: the first grocery the rules refused. */
  readonly refused: GroceryKind | null;
};

/** Reading and filling the crib's larder. */
export type LarderStore = {
  /** Follows how much of each grocery the crib has. Returns a stop. */
  watch(
    cribId: string,
    onChange: (larder: Larder) => void,
    onError: (error: Error) => void,
  ): () => void;
  /**
   * Delivers `basket` to the crib, paid for from `purse` as the person `uid`,
   * given the `larder` they last saw. Each grocery is paid for by the write
   * that delivers it, as the rules ask, one after another; if the crib's
   * acorns run out part way, as when someone else spent them first, what was
   * delivered stays delivered and the rest isn't.
   */
  order(
    cribId: string,
    uid: string,
    basket: Basket,
    purse: Purse,
    larder: Larder,
  ): Promise<Delivery>;
};

export const createLarderStore = (db: Firestore): LarderStore => {
  const groceryRef = (cribId: string, kind: GroceryKind) =>
    doc(db, cribChildPath(cribId, "larder", kind));

  return {
    watch(cribId, onChange, onError) {
      return onSnapshot(
        collection(db, cribChildPath(cribId, "larder")),
        (snapshot: QuerySnapshot) => onChange(larderOf(snapshot.docs)),
        onError,
      );
    },

    async order(cribId, uid, basket, purse, larder) {
      const delivered: Partial<Record<GroceryKind, number>> = {};
      // Once the first grocery is paid for, the purse is stored whatever it was.
      let paidFrom = purse;

      for (const { kind, count } of basketLines(basket)) {
        const grocery: Record<keyof LarderDocument, unknown> = {
          count: larder[kind] === undefined ? count : increment(count),
          change: { kind: "delivered", id: uid },
          changedBy: uid,
          changedAt: serverTimestamp(),
        };
        const batch = writeBatch(db);

        batch.set(groceryRef(cribId, kind), grocery, { merge: true });
        batch.set(
          purseRef(db, cribId),
          purseChange(paidFrom, -groceryPrices[kind] * count, "groceries", kind, uid),
          { merge: true },
        );

        try {
          await batch.commit();
        } catch {
          return { delivered, refused: kind };
        }

        delivered[kind] = count;
        paidFrom = { acorns: paidFrom.acorns - groceryPrices[kind] * count, stored: true };
      }

      return { delivered, refused: null };
    },
  };
};
