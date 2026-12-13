import {
  collection,
  doc,
  type DocumentReference,
  type DocumentSnapshot,
  type Firestore,
  increment,
  onSnapshot,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
  serverTimestamp,
  writeBatch,
} from "firebase/firestore";

import {
  type AquaticPlantKind,
  aquaticPlantKinds,
  cribChildPath,
  type PetSuppliesDocument,
  petSuppliesId,
  type PetSupplyChangeKind,
  petSupplyKinds,
  type PlantingDocument,
} from "@cribbit/models";

import { type PetBasket, petBasketCost, type PetStock } from "../pets/petSupplies";
import type { StoredPlanting } from "../pets/plantings";
import { type Purse, purseChange, purseRef } from "./purse";

/** What the crib has from the pet shop, as its supplies document stores it, or none. */
/**
 * The counts there are some of. Every write counts every kind, so a stored
 * count can be nought, and the crib should hold only what it has.
 */
const someOf = (counts: PetStock): PetStock => {
  return Object.fromEntries(Object.entries(counts).filter(([, count]) => count > 0));
};

export const stockFrom = (snapshot: DocumentSnapshot): PetStock => {
  return snapshot.exists() ? someOf((snapshot.data() as PetSuppliesDocument).stock) : {};
};

/** What grows in every aquarium in the crib, by the id of its piece, in id order. */
export const plantingsOf = (docs: readonly QueryDocumentSnapshot[]): StoredPlanting[] => {
  return docs
    .map((snapshot) => ({
      furnitureId: snapshot.id,
      plants: someOf((snapshot.data() as PlantingDocument).plants),
    }))
    .sort((a, b) => (a.furnitureId < b.furnitureId ? -1 : 1));
};

export const suppliesRef = (db: Firestore, cribId: string): DocumentReference => {
  return doc(db, cribChildPath(cribId, "petSupplies", petSuppliesId));
};

export const plantingRef = (
  db: Firestore,
  cribId: string,
  furnitureId: string,
): DocumentReference => {
  return doc(db, cribChildPath(cribId, "plantings", furnitureId));
};

/**
 * The crib's supplies moved by `by` of each, as `uid` for `kind` of the
 * person or tank `id`. Every count moves on the server, by none for most, so
 * two players shopping or planting at once both count, and a crib's first
 * write has every count the rules look for.
 */
export const suppliesChange = (
  by: PetStock,
  kind: PetSupplyChangeKind,
  id: string,
  uid: string,
) => {
  return {
    stock: Object.fromEntries(petSupplyKinds.map((each) => [each, increment(by[each] ?? 0)])),
    change: { kind, id },
    changedBy: uid,
    changedAt: serverTimestamp(),
  };
};

/** A tank's planting moved by `by` of each plant, as `uid`, on the server as the supplies are. */
const plantingChange = (by: Readonly<Partial<Record<AquaticPlantKind, number>>>, uid: string) => {
  return {
    plants: Object.fromEntries(aquaticPlantKinds.map((each) => [each, increment(by[each] ?? 0)])),
    changedBy: uid,
    changedAt: serverTimestamp(),
  };
};

/** What the web app follows of the pet shop's goods: what's at home, and what's planted where. */
export type PetGoods = {
  readonly stock: PetStock;
  readonly plantings: readonly StoredPlanting[];
};

/** Shopping at the pet shop and planting the aquariums, for the web app. */
export type PetStore = {
  /** Follows the crib's supplies and every tank's planting, once both are heard. Returns a stop. */
  watch(
    cribId: string,
    onChange: (goods: PetGoods) => void,
    onError: (error: Error) => void,
  ): () => void;
  /**
   * Buys `basket` for the crib as the person `uid`, paid for from `purse` in
   * the same write, as the rules ask, so it all arrives or none of it does.
   */
  buy(cribId: string, uid: string, basket: PetBasket, purse: Purse): Promise<void>;
  /** Plants one `plant` from the crib's supplies in the tank `furnitureId`, as `uid`. */
  plant(cribId: string, uid: string, furnitureId: string, plant: AquaticPlantKind): Promise<void>;
  /** Takes one `plant` out of the tank `furnitureId`, back into the crib's supplies, as `uid`. */
  takeOut(cribId: string, uid: string, furnitureId: string, plant: AquaticPlantKind): Promise<void>;
};

export const createPetStore = (db: Firestore): PetStore => {
  /** One plant moved between the supplies and a tank: `into` it, or out of it. */
  const move = async (
    cribId: string,
    uid: string,
    furnitureId: string,
    plant: AquaticPlantKind,
    into: boolean,
  ) => {
    const batch = writeBatch(db);
    const by = into ? 1 : -1;

    batch.set(
      suppliesRef(db, cribId),
      suppliesChange({ [plant]: -by }, into ? "planted" : "unplanted", furnitureId, uid),
      { merge: true },
    );
    batch.set(plantingRef(db, cribId, furnitureId), plantingChange({ [plant]: by }, uid), {
      merge: true,
    });
    await batch.commit();
  };

  return {
    watch(cribId, onChange, onError) {
      let stock: PetStock | undefined;
      let plantings: readonly StoredPlanting[] | undefined;
      const report = () => {
        if (stock !== undefined && plantings !== undefined) {
          onChange({ stock, plantings });
        }
      };
      const listeners = [
        onSnapshot(
          suppliesRef(db, cribId),
          (snapshot: DocumentSnapshot) => {
            stock = stockFrom(snapshot);
            report();
          },
          onError,
        ),
        onSnapshot(
          collection(db, cribChildPath(cribId, "plantings")),
          (snapshot: QuerySnapshot) => {
            plantings = plantingsOf(snapshot.docs);
            report();
          },
          onError,
        ),
      ];

      return () => listeners.forEach((stop) => stop());
    },
    async buy(cribId, uid, basket, purse) {
      const batch = writeBatch(db);

      batch.set(suppliesRef(db, cribId), suppliesChange(basket, "bought", uid, uid), {
        merge: true,
      });
      batch.set(
        purseRef(db, cribId),
        purseChange(purse, -petBasketCost(basket), "pet-supplies", petSuppliesId, uid),
        { merge: true },
      );
      await batch.commit();
    },
    plant(cribId, uid, furnitureId, plant) {
      return move(cribId, uid, furnitureId, plant, true);
    },
    takeOut(cribId, uid, furnitureId, plant) {
      return move(cribId, uid, furnitureId, plant, false);
    },
  };
};
