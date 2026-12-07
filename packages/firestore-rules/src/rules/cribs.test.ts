import { assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  Timestamp,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { describe, it } from "vitest";

import { cribChildPath, cribPath, mainPlanId } from "@cribbit/models";

import { cribId, newCrib, newCritter, newMembership, seedCrib } from "../fixtures";
import {
  ownerUid,
  playerUid,
  signedInAs,
  strangerUid,
  useRulesTestEnvironment,
} from "../rulesTestEnvironment";

describe("cribs", () => {
  const environment = useRulesTestEnvironment();

  it("founds a crib together with its owner's membership", async () => {
    const db = signedInAs(environment(), ownerUid).firestore();
    const batch = writeBatch(db);

    batch.set(doc(db, cribPath(cribId)), newCrib(ownerUid));
    batch.set(
      doc(db, cribChildPath(cribId, "members", ownerUid)),
      newMembership(ownerUid, "owner"),
    );

    await assertSucceeds(batch.commit());
    await assertSucceeds(getDoc(doc(db, cribPath(cribId))));
  });

  it("founds a crib with its plan, critters and tasks in the same batch", async () => {
    const db = signedInAs(environment(), ownerUid).firestore();
    const batch = writeBatch(db);

    batch.set(doc(db, cribPath(cribId)), newCrib(ownerUid));
    batch.set(
      doc(db, cribChildPath(cribId, "members", ownerUid)),
      newMembership(ownerUid, "owner"),
    );
    batch.set(doc(db, cribChildPath(cribId, "plans", mainPlanId)), {
      nodes: {},
      walls: {},
      openings: {},
      nextId: 1,
      updatedBy: ownerUid,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, cribChildPath(cribId, "critters", "pip")), newCritter());

    await assertSucceeds(batch.commit());
  });

  it("refuses to found a crib again over one that already stands", async () => {
    await seedCrib(environment());
    const db = signedInAs(environment(), ownerUid).firestore();
    const batch = writeBatch(db);

    batch.set(doc(db, cribPath(cribId)), newCrib(ownerUid));
    batch.set(
      doc(db, cribChildPath(cribId, "members", ownerUid)),
      newMembership(ownerUid, "owner"),
    );
    await assertFails(batch.commit());
  });

  it("refuses to fill a crib for someone who is not joining it", async () => {
    await seedCrib(environment());
    const db = signedInAs(environment(), strangerUid).firestore();
    const batch = writeBatch(db);

    batch.set(doc(db, cribChildPath(cribId, "critters", "intruder")), newCritter());
    await assertFails(batch.commit());
  });

  it("refuses a crib with nobody in it, or founded in someone else's name", async () => {
    const db = signedInAs(environment(), ownerUid).firestore();
    const alone = writeBatch(db);

    alone.set(doc(db, cribPath(cribId)), newCrib(ownerUid));
    await assertFails(alone.commit());

    const forged = writeBatch(db);

    forged.set(doc(db, cribPath(cribId)), newCrib(strangerUid));
    forged.set(
      doc(db, cribChildPath(cribId, "members", ownerUid)),
      newMembership(ownerUid, "owner"),
    );
    await assertFails(forged.commit());
  });

  it("shows a crib only to its members", async () => {
    await seedCrib(environment());

    await assertSucceeds(
      getDoc(doc(signedInAs(environment(), playerUid).firestore(), cribPath(cribId))),
    );
    await assertFails(
      getDoc(doc(signedInAs(environment(), strangerUid).firestore(), cribPath(cribId))),
    );
  });

  it("lets any member set the clock, stamped by the server", async () => {
    await seedCrib(environment());
    const crib = doc(signedInAs(environment(), playerUid).firestore(), cribPath(cribId));

    await assertSucceeds(
      updateDoc(crib, { clock: { minute: 600, speed: "pause", setAt: serverTimestamp() } }),
    );
    await assertFails(
      updateDoc(crib, { clock: { minute: 600, speed: "fast", setAt: Timestamp.fromMillis(0) } }),
    );
    await assertFails(
      updateDoc(crib, { clock: { minute: 600, speed: "rewind", setAt: serverTimestamp() } }),
    );
  });

  it("leaves renaming and deleting to the owner", async () => {
    await seedCrib(environment());
    const player = doc(signedInAs(environment(), playerUid).firestore(), cribPath(cribId));
    const owner = doc(signedInAs(environment(), ownerUid).firestore(), cribPath(cribId));

    await assertFails(updateDoc(player, { name: "Mine now" }));
    await assertFails(updateDoc(owner, { ownerUid: playerUid }));
    await assertSucceeds(updateDoc(owner, { name: "Bramble Hollow" }));
    await assertFails(deleteDoc(player));
    await assertSucceeds(deleteDoc(owner));
  });
});
