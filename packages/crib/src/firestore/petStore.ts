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
  updateDoc,
  type WithFieldValue,
  writeBatch,
} from "firebase/firestore";

import {
  type AquaticPlantKind,
  aquaticPlantKinds,
  cribChildPath,
  type PetCoat,
  type PetDocument,
  petPrices,
  type PetSpecies,
  type PetSuppliesDocument,
  petSuppliesId,
  type PetSupplyChangeKind,
  petSupplyKinds,
  type PlantingDocument,
} from "@punktown/models";

import type { StoredPet } from "../pets/pets";
import { type PetBasket, petBasketCost, type PetStock, stockOf } from "../pets/petSupplies";
import type { StoredPlanting } from "../pets/plantings";
import { type Purse, purseChange, purseRef } from "./purse";

/**
 * The counts there are some of. Every basket counts every kind, so a stored
 * count can be nought, and the crib should hold only what it has.
 */
const someOf = (counts: PetStock): PetStock => {
  return Object.fromEntries(Object.entries(counts).filter(([, count]) => count > 0));
};

/** What the crib has from the pet shop, as its supplies document stores it, or none. */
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

/** The crib's pets, in the order they came home. */
export const petsOf = (docs: readonly QueryDocumentSnapshot[]): StoredPet[] => {
  return docs
    .map((snapshot) => {
      const { name, species, coat, adoptedAt, fedAt, ate } = snapshot.data() as PetDocument;

      return { id: snapshot.id, name, species, coat, adoptedAt, fedAt, ate };
    })
    .sort((a, b) => a.adoptedAt - b.adoptedAt || (a.id < b.id ? -1 : 1));
};

export const petRef = (db: Firestore, cribId: string, petId: string): DocumentReference => {
  return doc(db, cribChildPath(cribId, "pets", petId));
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
 * The crib's supplies moved by `by` of each it names, as `uid` for `kind` of
 * the person, tank or pet `id`. The counts move on the server, so two players
 * shopping or planting at once both count. A basket names every supply, by
 * none for most, so the crib has every count a basket's rules look for; a
 * plant or a meal names only what moves, as its rules ask.
 */
export const suppliesChange = (
  by: PetStock,
  kind: PetSupplyChangeKind,
  id: string,
  uid: string,
) => {
  return {
    stock: Object.fromEntries(
      Object.entries(by).map(([each, count]) => [each, increment(count ?? 0)]),
    ),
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

/** A pet as someone picks it out at the pet shop, before it comes home. */
export type NewPet = {
  readonly id: string;
  readonly name: string;
  readonly species: PetSpecies;
  readonly coat: PetCoat;
};

/**
 * Shopping at the pet shop, planting the aquariums and adopting pets, for the
 * web app. The running crib follows the supplies and the pets, since runners
 * feed the pets from them; only what's planted is followed here.
 */
export type PetStore = {
  /** Follows every tank's planting. Returns a stop. */
  watchPlantings(
    cribId: string,
    onChange: (plantings: readonly StoredPlanting[]) => void,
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
  /**
   * Brings `pet` home as the person `uid` at the meadow `minute`, fed, paid
   * for from `purse` in the same write, as the rules ask.
   */
  adopt(cribId: string, uid: string, pet: NewPet, minute: number, purse: Purse): Promise<void>;
  /** Calls the pet `petId` `name` from now on, as `uid`. */
  rename(cribId: string, uid: string, petId: string, name: string): Promise<void>;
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
    watchPlantings(cribId, onChange, onError) {
      return onSnapshot(
        collection(db, cribChildPath(cribId, "plantings")),
        (snapshot: QuerySnapshot) => onChange(plantingsOf(snapshot.docs)),
        onError,
      );
    },
    async buy(cribId, uid, basket, purse) {
      const batch = writeBatch(db);

      const everything = Object.fromEntries(
        petSupplyKinds.map((kind) => [kind, stockOf(basket, kind)]),
      );

      batch.set(suppliesRef(db, cribId), suppliesChange(everything, "bought", uid, uid), {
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
    async adopt(cribId, uid, pet, minute, purse) {
      const batch = writeBatch(db);
      const adopted: WithFieldValue<PetDocument> = {
        name: pet.name,
        species: pet.species,
        coat: pet.coat,
        adoptedAt: minute,
        fedAt: minute,
        ate: null,
        adoptedBy: uid,
        changedBy: uid,
        changedAt: serverTimestamp(),
      };

      batch.set(petRef(db, cribId, pet.id), adopted);
      batch.set(
        purseRef(db, cribId),
        purseChange(purse, -petPrices[pet.species], "adopted", pet.id, uid),
        { merge: true },
      );
      await batch.commit();
    },
    rename(cribId, uid, petId, name) {
      return updateDoc(petRef(db, cribId, petId), {
        name,
        changedBy: uid,
        changedAt: serverTimestamp(),
      });
    },
  };
};
