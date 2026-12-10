import { assertFails, assertSucceeds, type RulesTestContext } from "@firebase/rules-unit-testing";
import {
  deleteDoc,
  doc,
  type DocumentData,
  getDoc,
  increment,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { describe, expect, it } from "vitest";

import { acornSettings, cribChildPath, mainPurseId } from "@cribbit/models";

import { cribId, newPiece, pursed, seed, seedCrib, yesterday } from "../fixtures";
import {
  playerUid,
  signedInAs,
  strangerUid,
  useRulesTestEnvironment,
} from "../rulesTestEnvironment";

/** A member's view of the database, as the rules see them. */
type Firestore = ReturnType<RulesTestContext["firestore"]>;

const pursePath = cribChildPath(cribId, "purses", mainPurseId);
const piecePath = (id: string) => cribChildPath(cribId, "furniture", id);
const taskPath = (id: string) => cribChildPath(cribId, "tasks", id);

/** A purse as it stands, holding `acorns`. */
const heldPurse = (acorns: number): DocumentData => ({
  acorns,
  change: { kind: "earned", id: "t0" },
  changedBy: playerUid,
  changedAt: yesterday,
});

const storedTask = (state: string): DocumentData => ({
  critterId: "pip",
  title: "Tidy the auth flow",
  state,
  order: 1,
  createdBy: playerUid,
  createdAt: yesterday,
  updatedAt: yesterday,
});

/** Puts a piece down and pays for it, in one write. */
const buy = (db: Firestore, id: string, purse: DocumentData, kind = "armchair") => {
  const batch = writeBatch(db);

  batch.set(doc(db, piecePath(id)), newPiece(playerUid, kind));
  batch.set(doc(db, pursePath), purse, { merge: true });

  return batch.commit();
};

/** Puts a piece away and changes the purse, in one write. */
const sell = (db: Firestore, id: string, purse: DocumentData) => {
  const batch = writeBatch(db);

  batch.delete(doc(db, piecePath(id)));
  batch.set(doc(db, pursePath), purse, { merge: true });

  return batch.commit();
};

/** Ends a task and changes the purse, in one write. */
const finish = (db: Firestore, id: string, state: string, purse: DocumentData) => {
  const batch = writeBatch(db);

  batch.update(doc(db, taskPath(id)), { state, updatedAt: serverTimestamp() });
  batch.set(doc(db, pursePath), purse, { merge: true });

  return batch.commit();
};

describe("the crib's acorns", () => {
  const environment = useRulesTestEnvironment();

  it("puts a piece from the catalogue down only as the same write pays its price", async () => {
    await seedCrib(environment());
    const db = signedInAs(environment(), playerUid).firestore();
    const { starting } = acornSettings;

    await assertFails(setDoc(doc(db, piecePath("f1")), newPiece(playerUid)));
    await assertFails(buy(db, "f1", pursed(playerUid, starting - 10, "bought", "f1")));
    await assertFails(buy(db, "f1", pursed(playerUid, starting - 30, "bought", "f2")));
    await assertFails(buy(db, "f1", pursed(playerUid, starting - 30, "bought", "f1"), "spaceship"));
    await assertSucceeds(buy(db, "f1", pursed(playerUid, starting - 30, "bought", "f1")));
    await assertSucceeds(
      buy(db, "f2", pursed(playerUid, increment(-30), "bought", "f2"), "bookshelf"),
    );

    const purse = await getDoc(doc(db, pursePath));

    expect(purse.data()?.acorns).toBe(starting - 60);
  });

  it("never spends more acorns than the crib holds", async () => {
    await seedCrib(environment());
    await seed(environment(), { [pursePath]: heldPurse(20) });
    const db = signedInAs(environment(), playerUid).firestore();

    await assertFails(buy(db, "f1", pursed(playerUid, increment(-30), "bought", "f1")));
    await assertSucceeds(
      buy(db, "f1", pursed(playerUid, increment(-10), "bought", "f1"), "potted-plant"),
    );
  });

  it("gives a piece's price back when it's put away, once", async () => {
    await seedCrib(environment());
    await seed(environment(), {
      [pursePath]: heldPurse(50),
      [piecePath("f1")]: { ...newPiece(playerUid), placedAt: yesterday },
      [piecePath("f2")]: { ...newPiece(playerUid, "rug"), placedAt: yesterday },
    });
    const db = signedInAs(environment(), playerUid).firestore();

    await assertFails(sell(db, "f1", pursed(playerUid, increment(45), "sold", "f1")));
    await assertSucceeds(sell(db, "f1", pursed(playerUid, increment(30), "sold", "f1")));
    await assertFails(sell(db, "f1", pursed(playerUid, increment(30), "sold", "f1")));
    // Putting a piece away without the refund only loses it.
    await assertSucceeds(deleteDoc(doc(db, piecePath("f2"))));
  });

  it("earns a task's acorns on the write that finishes it, and only once", async () => {
    await seedCrib(environment());
    await seed(environment(), {
      [taskPath("t1")]: storedTask("active"),
      [taskPath("t2")]: storedTask("active"),
    });
    const db = signedInAs(environment(), playerUid).firestore();
    const earned = acornSettings.starting + acornSettings.perTask;

    await assertFails(finish(db, "t1", "failed", pursed(playerUid, earned, "earned", "t1")));
    await assertFails(finish(db, "t1", "done", pursed(playerUid, earned + 5, "earned", "t1")));
    await assertSucceeds(finish(db, "t1", "done", pursed(playerUid, earned, "earned", "t1")));
    await assertFails(
      finish(db, "t1", "done", pursed(playerUid, increment(acornSettings.perTask), "earned", "t1")),
    );
    await assertFails(
      updateDoc(doc(db, taskPath("t1")), { state: "active", updatedAt: serverTimestamp() }),
    );
    // A task may still end without earning, as an older terminal ends it.
    await assertSucceeds(
      updateDoc(doc(db, taskPath("t2")), { state: "done", updatedAt: serverTimestamp() }),
    );
  });

  it("keeps the purse for good, its changes signed and stamped, and away from strangers", async () => {
    await seedCrib(environment());
    await seed(environment(), {
      [pursePath]: heldPurse(50),
      [taskPath("t1")]: storedTask("active"),
    });
    const db = signedInAs(environment(), playerUid).firestore();
    const stranger = signedInAs(environment(), strangerUid).firestore();

    await assertSucceeds(getDoc(doc(db, pursePath)));
    await assertFails(getDoc(doc(stranger, pursePath)));
    await assertFails(deleteDoc(doc(db, pursePath)));
    await assertFails(
      finish(db, "t1", "done", { ...pursed(strangerUid, increment(10), "earned", "t1") }),
    );
    await assertFails(
      finish(db, "t1", "done", {
        ...pursed(playerUid, increment(10), "earned", "t1"),
        changedAt: yesterday,
      }),
    );
    await assertFails(setDoc(doc(db, cribChildPath(cribId, "purses", "spare")), heldPurse(1_000)));
  });
});
