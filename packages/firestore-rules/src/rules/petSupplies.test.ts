import { assertFails, assertSucceeds, type RulesTestContext } from "@firebase/rules-unit-testing";
import {
  deleteDoc,
  doc,
  type DocumentData,
  increment,
  serverTimestamp,
  setDoc,
  writeBatch,
} from "firebase/firestore";
import { describe, it } from "vitest";

import {
  acornSettings,
  type AquaticPlantKind,
  aquaticPlantKinds,
  cribChildPath,
  furniturePrices,
  mainPurseId,
  petSuppliesId,
  type PetSupplyChangeKind,
  type PetSupplyKind,
  petSupplyKinds,
} from "@punktown/models";

import { cribId, newPiece, pursed, seed, seedCrib, yesterday } from "../fixtures";
import {
  ownerUid,
  playerUid,
  signedInAs,
  strangerUid,
  useRulesTestEnvironment,
} from "../rulesTestEnvironment";

type Firestore = ReturnType<RulesTestContext["firestore"]>;

const suppliesPath = cribChildPath(cribId, "petSupplies", petSuppliesId);
const pursePath = cribChildPath(cribId, "purses", mainPurseId);
const piecePath = cribChildPath(cribId, "furniture", "tank-1");
const plantingPath = cribChildPath(cribId, "plantings", "tank-1");

type Counts = Partial<Record<PetSupplyKind, number>>;

/** The crib's supplies as `uid` leaves them, holding `counts` and none of anything else. */
const supplies = (
  uid: string,
  kind: PetSupplyChangeKind,
  id: string,
  counts: Counts,
): DocumentData => ({
  stock: Object.fromEntries(petSupplyKinds.map((each) => [each, counts[each] ?? 0])),
  change: { kind, id },
  changedBy: uid,
  changedAt: serverTimestamp(),
});

/** A tank's planting as `uid` leaves it, with `counts` growing in it. */
const planting = (uid: string, counts: Partial<Record<AquaticPlantKind, number>>) => ({
  plants: Object.fromEntries(aquaticPlantKinds.map((each) => [each, counts[each] ?? 0])),
  changedBy: uid,
  changedAt: serverTimestamp(),
});

/** One write moving plants between the crib's supplies and tank-1, as `uid`. */
const moving = (
  db: Firestore,
  uid: string,
  kind: PetSupplyChangeKind,
  stock: Counts,
  plants: Partial<Record<AquaticPlantKind, number>>,
) => {
  const batch = writeBatch(db);

  batch.set(doc(db, suppliesPath), supplies(uid, kind, "tank-1", stock));
  batch.set(doc(db, plantingPath), planting(uid, plants));

  return batch.commit();
};

describe("the pet shop's supplies", () => {
  const environment = useRulesTestEnvironment();

  it("lets any member buy from the pet shop, paid for by the same write", async () => {
    await seedCrib(environment());
    const player = signedInAs(environment(), playerUid).firestore();
    const stranger = signedInAs(environment(), strangerUid).firestore();
    const basket = { eelgrass: 2, "moss-ball": 1 };
    const cost = 2 * 4 + 1 * 2;
    const buying = (db: Firestore, uid: string, counts: Counts, acorns: number, by = uid) => {
      const batch = writeBatch(db);

      batch.set(doc(db, suppliesPath), supplies(uid, "bought", by, counts));
      batch.set(doc(db, pursePath), pursed(uid, acorns, "pet-supplies", petSuppliesId));

      return batch.commit();
    };

    await assertFails(
      setDoc(doc(player, suppliesPath), supplies(playerUid, "bought", playerUid, basket)),
    );
    await assertFails(buying(player, playerUid, basket, acornSettings.starting - cost + 5));
    await assertFails(buying(player, playerUid, basket, acornSettings.starting - cost, ownerUid));
    await assertFails(buying(stranger, strangerUid, basket, acornSettings.starting - cost));
    await assertSucceeds(buying(player, playerUid, basket, acornSettings.starting - cost));

    const again = writeBatch(player);

    again.set(
      doc(player, suppliesPath),
      {
        ...supplies(playerUid, "bought", playerUid, {}),
        stock: Object.fromEntries(
          petSupplyKinds.map((kind) => [kind, increment(kind === "water-lily" ? 1 : 0)]),
        ),
      },
      { merge: true },
    );
    again.set(
      doc(player, pursePath),
      pursed(playerUid, increment(-8), "pet-supplies", petSuppliesId),
      {
        merge: true,
      },
    );
    await assertSucceeds(again.commit());

    // Buying never gives any back, so nothing sells for acorns.
    await assertFails(
      buying(
        player,
        playerUid,
        { eelgrass: 3, "water-lily": 1 },
        acornSettings.starting - cost - 8 - 4 + 2,
      ),
    );
  });

  it("sells to a town whose supplies were counted before the shop sold everything it does now", async () => {
    await seedCrib(environment());
    await seed(environment(), {
      [suppliesPath]: {
        ...supplies(ownerUid, "bought", ownerUid, {}),
        stock: { eelgrass: 2 },
        changedAt: yesterday,
      },
      [pursePath]: {
        ...pursed(ownerUid, 100, "pet-supplies", petSuppliesId),
        changedAt: yesterday,
      },
    });
    const player = signedInAs(environment(), playerUid).firestore();
    const buying = (acorns: number, stock: DocumentData) => {
      const batch = writeBatch(player);

      batch.set(doc(player, suppliesPath), {
        ...supplies(playerUid, "bought", playerUid, {}),
        stock,
      });
      batch.set(doc(player, pursePath), pursed(playerUid, acorns, "pet-supplies", petSuppliesId));

      return batch.commit();
    };
    const everything = supplies(playerUid, "bought", playerUid, { eelgrass: 3, hornwort: 1 }).stock;

    // One more eelgrass at 4 and a first hornwort at 3, with every supply counted from now on.
    await assertFails(buying(100, everything));
    await assertFails(buying(93, { eelgrass: 3, hornwort: 1 }));
    await assertSucceeds(buying(93, everything));
  });

  it("plants only what the town has, in a standing aquarium with room for it", async () => {
    await seedCrib(environment());
    await seed(environment(), {
      [piecePath]: { ...newPiece(ownerUid, "fishbowl"), placedAt: yesterday },
      [cribChildPath(cribId, "furniture", "jar-1")]: {
        ...newPiece(ownerUid, "moss-jar"),
        placedAt: yesterday,
      },
      [suppliesPath]: {
        ...supplies(ownerUid, "bought", ownerUid, { eelgrass: 3, hornwort: 1 }),
        changedAt: yesterday,
      },
    });
    const player = signedInAs(environment(), playerUid).firestore();

    await assertFails(setDoc(doc(player, plantingPath), planting(playerUid, { eelgrass: 1 })));
    await assertFails(
      moving(player, playerUid, "planted", { eelgrass: 3, hornwort: 1 }, { eelgrass: 1 }),
    );
    await assertSucceeds(
      moving(player, playerUid, "planted", { eelgrass: 2, hornwort: 1 }, { eelgrass: 1 }),
    );
    await assertSucceeds(
      moving(player, playerUid, "planted", { eelgrass: 2 }, { eelgrass: 1, hornwort: 1 }),
    );
    // A fishbowl has room for two.
    await assertFails(
      moving(player, playerUid, "planted", { eelgrass: 1 }, { eelgrass: 2, hornwort: 1 }),
    );

    // Planting never pays anything back.
    const refund = writeBatch(player);

    refund.set(
      doc(player, suppliesPath),
      supplies(playerUid, "unplanted", "tank-1", { eelgrass: 2, hornwort: 1 }),
    );
    refund.set(doc(player, plantingPath), planting(playerUid, { eelgrass: 1 }));
    refund.set(
      doc(player, pursePath),
      pursed(playerUid, acornSettings.starting + 3, "pet-supplies", petSuppliesId),
    );
    await assertFails(refund.commit());

    await assertSucceeds(
      moving(player, playerUid, "unplanted", { eelgrass: 2, hornwort: 1 }, { eelgrass: 1 }),
    );
    await assertFails(moving(player, playerUid, "unplanted", { eelgrass: 4, hornwort: 1 }, {}));

    // A terrarium is no place for waterweed.
    const jar = writeBatch(player);

    jar.set(
      doc(player, suppliesPath),
      supplies(playerUid, "planted", "jar-1", { eelgrass: 1, hornwort: 1 }),
    );
    jar.set(
      doc(player, cribChildPath(cribId, "plantings", "jar-1")),
      planting(playerUid, { eelgrass: 1 }),
    );
    await assertFails(jar.commit());
  });

  it("gives a tank's plants back as it's put away, and only then clears its planting", async () => {
    await seedCrib(environment());
    await seed(environment(), {
      [piecePath]: { ...newPiece(ownerUid, "fish-tank"), placedAt: yesterday },
      [plantingPath]: {
        ...planting(ownerUid, { eelgrass: 2, "moss-ball": 1 }),
        changedAt: yesterday,
      },
      [suppliesPath]: { ...supplies(ownerUid, "planted", "tank-1", {}), changedAt: yesterday },
    });
    const owner = signedInAs(environment(), ownerUid).firestore();
    const puttingAway = (back: Counts) => {
      const batch = writeBatch(owner);

      batch.delete(doc(owner, piecePath));
      batch.set(
        doc(owner, pursePath),
        pursed(ownerUid, acornSettings.starting + furniturePrices["fish-tank"], "sold", "tank-1"),
      );
      batch.delete(doc(owner, plantingPath));
      batch.set(doc(owner, suppliesPath), supplies(ownerUid, "unplanted", "tank-1", back));

      return batch.commit();
    };

    await assertFails(deleteDoc(doc(owner, plantingPath)));
    await assertFails(puttingAway({ eelgrass: 3, "moss-ball": 1 }));
    await assertSucceeds(puttingAway({ eelgrass: 2, "moss-ball": 1 }));
  });
});
