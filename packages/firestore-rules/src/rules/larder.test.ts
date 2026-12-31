import { assertFails, assertSucceeds, type RulesTestContext } from "@firebase/rules-unit-testing";
import {
  deleteDoc,
  doc,
  type DocumentData,
  type FieldValue,
  getDoc,
  increment,
  serverTimestamp,
  setDoc,
  writeBatch,
} from "firebase/firestore";
import { describe, expect, it } from "vitest";

import { acornSettings, cribChildPath, mainPurseId } from "@punktown/models";

import { cribId, pursed, seed, seedCrib, yesterday } from "../fixtures";
import {
  playerUid,
  signedInAs,
  strangerUid,
  useRulesTestEnvironment,
} from "../rulesTestEnvironment";

/** A member's view of the database, as the rules see them. */
type Firestore = ReturnType<RulesTestContext["firestore"]>;

const pursePath = cribChildPath(cribId, "purses", mainPurseId);
const groceryPath = (kind: string) => cribChildPath(cribId, "larder", kind);

/** A grocery as an order leaves it, `count` of it, delivered to `uid`. */
const delivered = (uid: string, count: number | FieldValue): DocumentData => ({
  count,
  change: { kind: "delivered", id: uid },
  changedBy: uid,
  changedAt: serverTimestamp(),
});

/** Delivers `grocery` and pays for it, in one write. */
const order = (db: Firestore, grocery: string, larder: DocumentData, purse: DocumentData) => {
  const batch = writeBatch(db);

  batch.set(doc(db, groceryPath(grocery)), larder, { merge: true });
  batch.set(doc(db, pursePath), purse, { merge: true });

  return batch.commit();
};

describe("the town's larder", () => {
  const environment = useRulesTestEnvironment();
  const { starting } = acornSettings;

  it("delivers a grocery only as the same write pays its price for each one", async () => {
    await seedCrib(environment());
    const db = signedInAs(environment(), playerUid).firestore();

    // Eggs cost 2 acorns each.
    await assertFails(setDoc(doc(db, groceryPath("eggs")), delivered(playerUid, 3)));
    await assertFails(
      order(
        db,
        "eggs",
        delivered(playerUid, 3),
        pursed(playerUid, starting - 2, "groceries", "eggs"),
      ),
    );
    await assertFails(
      order(
        db,
        "eggs",
        delivered(playerUid, 3),
        pursed(playerUid, starting - 6, "groceries", "milk"),
      ),
    );
    await assertSucceeds(
      order(
        db,
        "eggs",
        delivered(playerUid, 3),
        pursed(playerUid, starting - 6, "groceries", "eggs"),
      ),
    );
    // More of the same: two more, at 2 acorns each.
    await assertSucceeds(
      order(
        db,
        "eggs",
        delivered(playerUid, increment(2)),
        pursed(playerUid, increment(-4), "groceries", "eggs"),
      ),
    );

    const [eggs, purse] = await Promise.all([
      getDoc(doc(db, groceryPath("eggs"))),
      getDoc(doc(db, pursePath)),
    ]);

    expect(eggs.data()?.count).toBe(5);
    expect(purse.data()?.acorns).toBe(starting - 10);
  });

  it("keeps only groceries there are to order, delivered to whoever pays", async () => {
    await seedCrib(environment());
    const db = signedInAs(environment(), playerUid).firestore();

    await assertFails(
      order(
        db,
        "caviar",
        delivered(playerUid, 1),
        pursed(playerUid, starting - 1, "groceries", "caviar"),
      ),
    );
    await assertFails(
      order(
        db,
        "milk",
        delivered("someone", 1),
        pursed(playerUid, starting - 1, "groceries", "milk"),
      ),
    );
  });

  it("never takes a delivery back, and never gives acorns back for groceries", async () => {
    await seedCrib(environment());
    await seed(environment(), {
      [groceryPath("milk")]: { ...delivered(playerUid, 4), changedAt: yesterday },
      [pursePath]: { ...pursed(playerUid, 50, "groceries", "milk"), changedAt: yesterday },
    });
    const db = signedInAs(environment(), playerUid).firestore();

    await assertFails(
      order(db, "milk", delivered(playerUid, 2), pursed(playerUid, 52, "groceries", "milk")),
    );
    await assertFails(
      order(db, "milk", delivered(playerUid, 4), pursed(playerUid, 50, "groceries", "milk")),
    );
    await assertFails(deleteDoc(doc(db, groceryPath("milk"))));
  });

  it("refuses an order the town's acorns can't cover", async () => {
    await seedCrib(environment());
    await seed(environment(), {
      [pursePath]: { ...pursed(playerUid, 3, "earned", "t1"), changedAt: yesterday },
    });
    const db = signedInAs(environment(), playerUid).firestore();

    await assertFails(
      order(
        db,
        "chicken",
        delivered(playerUid, 1),
        pursed(playerUid, increment(-4), "groceries", "chicken"),
      ),
    );
    await assertSucceeds(
      order(
        db,
        "bread",
        delivered(playerUid, 3),
        pursed(playerUid, increment(-3), "groceries", "bread"),
      ),
    );
  });

  it("shows the larder only to the town's members", async () => {
    await seedCrib(environment());
    await seed(environment(), {
      [groceryPath("milk")]: { ...delivered(playerUid, 4), changedAt: yesterday },
    });

    await assertSucceeds(
      getDoc(doc(signedInAs(environment(), playerUid).firestore(), groceryPath("milk"))),
    );
    await assertFails(
      getDoc(doc(signedInAs(environment(), strangerUid).firestore(), groceryPath("milk"))),
    );
  });
});
