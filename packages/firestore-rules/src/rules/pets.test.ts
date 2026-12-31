import { assertFails, assertSucceeds, type RulesTestContext } from "@firebase/rules-unit-testing";
import {
  deleteDoc,
  doc,
  type DocumentData,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { describe, it } from "vitest";

import {
  acornSettings,
  cribChildPath,
  mainPurseId,
  type PetFoodKind,
  petPrices,
  petSuppliesId,
  type PetSupplyKind,
  petSupplyKinds,
} from "@punktown/models";

import { cribId, pursed, seed, seedCrib, yesterday } from "../fixtures";
import {
  ownerUid,
  playerUid,
  signedInAs,
  strangerUid,
  useRulesTestEnvironment,
} from "../rulesTestEnvironment";

type Firestore = ReturnType<RulesTestContext["firestore"]>;

const petPath = cribChildPath(cribId, "pets", "pet-1");
const pursePath = cribChildPath(cribId, "purses", mainPurseId);
const suppliesPath = cribChildPath(cribId, "petSupplies", petSuppliesId);

/** A pet as `uid` brings it home at minute 600. */
const newPet = (uid: string, species = "cat", coat = "ginger"): DocumentData => ({
  name: "Mochi",
  species,
  coat,
  adoptedAt: 600,
  fedAt: 600,
  ate: null,
  adoptedBy: uid,
  changedBy: uid,
  changedAt: serverTimestamp(),
});

/** The crib's supplies holding `counts`, as `uid` leaves them after `pet` ate. */
const supplies = (
  uid: string,
  counts: Partial<Record<PetSupplyKind, number>>,
  pet = "pet-1",
): DocumentData => ({
  stock: Object.fromEntries(petSupplyKinds.map((each) => [each, counts[each] ?? 0])),
  change: { kind: "eaten", id: pet },
  changedBy: uid,
  changedAt: serverTimestamp(),
});

/** `uid` adopting a pet, paying `acorns` left in the purse. */
const adopting = (db: Firestore, uid: string, pet: DocumentData, acorns: number) => {
  const batch = writeBatch(db);

  batch.set(doc(db, petPath), pet);
  batch.set(doc(db, pursePath), pursed(uid, acorns, "adopted", "pet-1"));

  return batch.commit();
};

/** `uid` recording that pet-1 ate `food` at minute 900, leaving the supplies holding `left`. */
const feeding = (
  db: Firestore,
  uid: string,
  food: PetFoodKind,
  left: Partial<Record<PetSupplyKind, number>>,
) => {
  const batch = writeBatch(db);

  batch.update(doc(db, petPath), {
    fedAt: 900,
    ate: food,
    changedBy: uid,
    changedAt: serverTimestamp(),
  });
  batch.set(doc(db, suppliesPath), supplies(uid, left));

  return batch.commit();
};

/** A crib with a cat at home and two tins of tuna and a bag of dog kibble in. */
const withCat = async (environment: Parameters<typeof seed>[0]): Promise<void> => {
  await seedCrib(environment);
  await seed(environment, {
    [petPath]: { ...newPet(ownerUid), changedAt: yesterday },
    [suppliesPath]: {
      ...supplies(ownerUid, { "tuna-tin": 2, "dog-kibble": 1 }),
      change: { kind: "bought", id: ownerUid },
      changedAt: yesterday,
    },
  });
};

describe("the crib's pets", () => {
  const environment = useRulesTestEnvironment();

  it("lets any member adopt a pet in a coat its kind comes in, paid for by the same write", async () => {
    await seedCrib(environment());
    const player = signedInAs(environment(), playerUid).firestore();
    const stranger = signedInAs(environment(), strangerUid).firestore();
    const paid = acornSettings.starting - petPrices.dog;

    await assertFails(setDoc(doc(player, petPath), newPet(playerUid, "dog", "golden")));
    await assertFails(adopting(player, playerUid, newPet(playerUid, "dog", "golden"), paid + 10));
    await assertFails(adopting(player, playerUid, newPet(playerUid, "dog", "ginger"), paid));
    await assertFails(adopting(player, playerUid, newPet(ownerUid, "dog", "golden"), paid));
    await assertFails(
      adopting(player, playerUid, { ...newPet(playerUid, "dog", "golden"), fedAt: 0 }, paid),
    );
    await assertFails(adopting(stranger, strangerUid, newPet(strangerUid, "dog", "golden"), paid));
    await assertSucceeds(adopting(player, playerUid, newPet(playerUid, "dog", "golden"), paid));
    await assertFails(deleteDoc(doc(player, petPath)));
  });

  it("lets a member rename a pet, but never change what it is", async () => {
    await withCat(environment());
    const player = signedInAs(environment(), playerUid).firestore();
    const renamed = { changedBy: playerUid, changedAt: serverTimestamp() };

    await assertSucceeds(updateDoc(doc(player, petPath), { ...renamed, name: "Tofu" }));
    await assertFails(updateDoc(doc(player, petPath), { ...renamed, species: "dog" }));
    await assertFails(updateDoc(doc(player, petPath), { ...renamed, coat: "black" }));
    await assertFails(updateDoc(doc(player, petPath), { ...renamed, fedAt: 900 }));
  });

  it("feeds a pet only one meal of its own food, taken from the crib's supplies", async () => {
    await withCat(environment());
    const player = signedInAs(environment(), playerUid).firestore();

    // Dog food for a cat, two tins for one meal, and food that never left the cupboard.
    await assertFails(feeding(player, playerUid, "dog-kibble", { "tuna-tin": 2 }));
    await assertFails(feeding(player, playerUid, "tuna-tin", { "dog-kibble": 1 }));
    await assertFails(feeding(player, playerUid, "tuna-tin", { "tuna-tin": 2, "dog-kibble": 1 }));
    await assertFails(
      setDoc(doc(player, suppliesPath), supplies(playerUid, { "tuna-tin": 1, "dog-kibble": 1 })),
    );
    await assertSucceeds(
      feeding(player, playerUid, "tuna-tin", { "tuna-tin": 1, "dog-kibble": 1 }),
    );
  });
});
