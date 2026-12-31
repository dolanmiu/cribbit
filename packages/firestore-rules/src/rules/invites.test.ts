import { assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  Timestamp,
  where,
} from "firebase/firestore";
import { describe, it } from "vitest";

import { collections, invitePath } from "@punktown/models";

import { cribId, inviteCode, newInvite, seedCrib } from "../fixtures";
import {
  ownerUid,
  playerUid,
  signedInAs,
  strangerUid,
  useRulesTestEnvironment,
} from "../rulesTestEnvironment";

const nextWeek = (days: number): Timestamp => Timestamp.fromMillis(Date.now() + days * 86_400_000);

describe("invites", () => {
  const environment = useRulesTestEnvironment();

  it("lets the owner open an invite for up to a week", async () => {
    await seedCrib(environment());
    const db = signedInAs(environment(), ownerUid).firestore();

    await assertSucceeds(setDoc(doc(db, invitePath("fresh")), newInvite(nextWeek(6))));
    await assertFails(setDoc(doc(db, invitePath("forever")), newInvite(nextWeek(8))));
    await assertFails(
      setDoc(doc(db, invitePath("stale")), newInvite(Timestamp.fromMillis(Date.now() - 1000))),
    );
  });

  it("keeps invites to the owner", async () => {
    await seedCrib(environment());
    const db = signedInAs(environment(), playerUid).firestore();

    await assertFails(
      setDoc(doc(db, invitePath("fresh")), { ...newInvite(), createdBy: playerUid }),
    );
    await assertFails(deleteDoc(doc(db, invitePath(inviteCode))));
    await assertSucceeds(
      deleteDoc(doc(signedInAs(environment(), ownerUid).firestore(), invitePath(inviteCode))),
    );
  });

  it("lists a town's invites to its owner, and to nobody else", async () => {
    await seedCrib(environment());
    const ofCrib = (uid: string) =>
      query(
        collection(signedInAs(environment(), uid).firestore(), collections.invites),
        where("cribId", "==", cribId),
      );

    await assertSucceeds(getDocs(ofCrib(ownerUid)));
    await assertFails(getDocs(ofCrib(playerUid)));
    await assertFails(getDocs(ofCrib(strangerUid)));
    await assertFails(
      getDocs(collection(signedInAs(environment(), ownerUid).firestore(), collections.invites)),
    );
  });

  it("shows an invite to anyone signed in who has its code, but lists none", async () => {
    await seedCrib(environment());
    const stranger = signedInAs(environment(), strangerUid).firestore();

    await assertSucceeds(getDoc(doc(stranger, invitePath(inviteCode))));
    await assertFails(getDocs(collection(stranger, collections.invites)));
    await assertFails(
      getDoc(doc(environment().unauthenticatedContext().firestore(), invitePath(inviteCode))),
    );
  });
});
