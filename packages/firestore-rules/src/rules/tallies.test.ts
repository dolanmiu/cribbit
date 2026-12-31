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

import { cribChildPath, mainTalliesId, type TallyKind } from "@punktown/models";

import { cribId, newPiece, seed, seedCrib, storedTask, yesterday } from "../fixtures";
import {
  playerUid,
  signedInAs,
  strangerUid,
  useRulesTestEnvironment,
} from "../rulesTestEnvironment";

/** A member's view of the database, as the rules see them. */
type Firestore = ReturnType<RulesTestContext["firestore"]>;

const talliesPath = cribChildPath(cribId, "tallies", mainTalliesId);
const taskPath = (id: string) => cribChildPath(cribId, "tasks", id);
const piecePath = (id: string) => cribChildPath(cribId, "furniture", id);

/** The tallies as a write leaves them, counting `kind` for the task `id`. */
const counted = (
  done: number,
  lookedOver: number,
  kind: TallyKind,
  id: string,
  changedBy = playerUid,
): DocumentData => ({
  done,
  lookedOver,
  change: { kind, id },
  changedBy,
  changedAt: serverTimestamp(),
});

/** The tallies as they stand, at `done` and `lookedOver`. */
const storedTallies = (done: number, lookedOver: number): DocumentData => ({
  done,
  lookedOver,
  change: { kind: "done", id: "t0" },
  changedBy: playerUid,
  changedAt: yesterday,
});

/** Ends a task and counts it, in one write. */
const end = (db: Firestore, id: string, state: string, tallies: DocumentData) => {
  const batch = writeBatch(db);

  batch.update(doc(db, taskPath(id)), {
    state,
    report: "Tidied it.",
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, talliesPath), tallies);

  return batch.commit();
};

/** Looks finished work over and counts it, in one write. */
const lookOver = (db: Firestore, id: string, tallies: DocumentData) => {
  const batch = writeBatch(db);

  batch.update(doc(db, taskPath(id)), {
    review: { verdict: "accepted", by: playerUid, at: serverTimestamp() },
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, talliesPath), tallies);

  return batch.commit();
};

describe("the crib's tallies", () => {
  const environment = useRulesTestEnvironment();

  it("counts a task done only by the write that ends it, by one", async () => {
    await seedCrib(environment());
    await seed(environment(), {
      [taskPath("t1")]: storedTask("active"),
      [taskPath("t2")]: storedTask("active"),
      [taskPath("t3")]: storedTask("done", { report: "Done before." }),
    });
    const db = signedInAs(environment(), playerUid).firestore();

    await assertFails(setDoc(doc(db, talliesPath), counted(1, 0, "done", "t1")));
    await assertFails(end(db, "t1", "failed", counted(1, 0, "done", "t1")));
    await assertFails(end(db, "t1", "done", counted(2, 0, "done", "t1")));
    await assertFails(end(db, "t1", "done", counted(1, 1, "done", "t1")));
    await assertFails(end(db, "t1", "done", counted(1, 0, "done", "t1", "someone-else")));
    await assertSucceeds(end(db, "t1", "done", counted(1, 0, "done", "t1")));

    // Each counts on from what's stored, whoever counted last.
    await assertFails(end(db, "t2", "done", counted(1, 0, "done", "t2")));
    await assertSucceeds(end(db, "t2", "done", counted(2, 0, "done", "t2")));

    // A task already done has been counted.
    await assertFails(setDoc(doc(db, talliesPath), counted(3, 0, "done", "t3")));
  });

  it("counts work looked over once, as its review is written", async () => {
    await seedCrib(environment());
    await seed(environment(), {
      [talliesPath]: storedTallies(3, 2),
      [taskPath("t1")]: storedTask("done", { report: "Tidied it." }),
      [taskPath("t2")]: storedTask("done", {
        report: "Tidied it.",
        review: { verdict: "accepted", by: playerUid, at: yesterday },
      }),
    });
    const db = signedInAs(environment(), playerUid).firestore();

    await assertFails(setDoc(doc(db, talliesPath), counted(3, 3, "lookedOver", "t1")));
    await assertFails(lookOver(db, "t1", counted(4, 3, "lookedOver", "t1")));
    await assertFails(lookOver(db, "t1", counted(3, 4, "lookedOver", "t1")));
    await assertSucceeds(lookOver(db, "t1", counted(3, 3, "lookedOver", "t1")));

    // Work looked over already has been counted.
    await assertFails(setDoc(doc(db, talliesPath), counted(3, 4, "lookedOver", "t2")));
  });

  it("keeps the tallies to members, and for good", async () => {
    await seedCrib(environment());
    await seed(environment(), {
      [talliesPath]: storedTallies(3, 2),
      [taskPath("t1")]: storedTask("active"),
    });
    const player = signedInAs(environment(), playerUid).firestore();
    const stranger = signedInAs(environment(), strangerUid).firestore();

    await assertFails(end(stranger, "t1", "done", counted(4, 2, "done", "t1", strangerUid)));
    await assertFails(updateDoc(doc(player, talliesPath), { done: 40 }));
    await assertFails(deleteDoc(doc(player, talliesPath)));
  });
});

describe("treasures", () => {
  const environment = useRulesTestEnvironment();

  it("go down free once the crib has found them, under their own kind, one of each", async () => {
    await seedCrib(environment());
    const db = signedInAs(environment(), playerUid).firestore();
    const can = newPiece(playerUid, "watering-can");

    // A crib that has counted nothing has found nothing.
    await assertFails(setDoc(doc(db, piecePath("watering-can")), can));

    await seed(environment(), { [talliesPath]: storedTallies(1, 0) });

    await assertFails(setDoc(doc(db, piecePath("f1")), can));
    await assertFails(
      setDoc(doc(db, piecePath("garden-gnome")), newPiece(playerUid, "garden-gnome")),
    );
    await assertFails(setDoc(doc(db, piecePath("spyglass")), newPiece(playerUid, "spyglass")));
    await assertSucceeds(setDoc(doc(db, piecePath("watering-can")), can));

    // Moving it keeps it what it is, and putting it away gives nothing back.
    await assertFails(updateDoc(doc(db, piecePath("watering-can")), { kind: "garden-gnome" }));
    await assertSucceeds(updateDoc(doc(db, piecePath("watering-can")), { rotation: Math.PI }));
    await assertSucceeds(deleteDoc(doc(db, piecePath("watering-can"))));
  });

  it("can't be had for acorns, nor turn a bought piece into one", async () => {
    await seedCrib(environment());
    await seed(environment(), {
      [piecePath("f1")]: { ...newPiece(playerUid, "rug"), placedAt: yesterday },
    });
    const db = signedInAs(environment(), playerUid).firestore();
    const batch = writeBatch(db);

    batch.set(doc(db, piecePath("sundial")), newPiece(playerUid, "sundial"));
    batch.set(doc(db, cribChildPath(cribId, "purses", "main")), {
      acorns: 120,
      change: { kind: "bought", id: "sundial" },
      changedBy: playerUid,
      changedAt: serverTimestamp(),
    });

    await assertFails(batch.commit());
    await assertFails(updateDoc(doc(db, piecePath("f1")), { kind: "sundial" }));
  });
});
