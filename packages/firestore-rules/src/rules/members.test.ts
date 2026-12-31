import { assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import {
  collectionGroup,
  deleteDoc,
  doc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { describe, it } from "vitest";

import { cribChildPath, invitePath } from "@punktown/models";

import {
  cribId,
  inviteCode,
  newInvite,
  newMembership,
  seed,
  seedCrib,
  yesterday,
} from "../fixtures";
import {
  ownerUid,
  playerUid,
  signedInAs,
  strangerUid,
  useRulesTestEnvironment,
} from "../rulesTestEnvironment";

const membership = (uid: string): string => cribChildPath(cribId, "members", uid);

describe("members", () => {
  const environment = useRulesTestEnvironment();

  it("lets someone join with an open invite to that crib", async () => {
    await seedCrib(environment());
    const db = signedInAs(environment(), strangerUid).firestore();

    await assertSucceeds(
      setDoc(doc(db, membership(strangerUid)), newMembership(strangerUid, "player", inviteCode)),
    );
  });

  it("refuses joining without a real, open invite, or as the owner", async () => {
    await seedCrib(environment());
    await seed(environment(), {
      [invitePath("expired")]: { ...newInvite(yesterday), createdAt: yesterday },
      [invitePath("elsewhere")]: { ...newInvite(), cribId: "crib-2", createdAt: yesterday },
    });
    const ref = doc(signedInAs(environment(), strangerUid).firestore(), membership(strangerUid));

    await assertFails(setDoc(ref, newMembership(strangerUid, "player")));
    await assertFails(setDoc(ref, newMembership(strangerUid, "player", "made-up")));
    await assertFails(setDoc(ref, newMembership(strangerUid, "player", "expired")));
    await assertFails(setDoc(ref, newMembership(strangerUid, "player", "elsewhere")));
    await assertFails(setDoc(ref, newMembership(strangerUid, "owner")));
    await assertFails(setDoc(ref, newMembership(strangerUid, "owner", inviteCode)));
  });

  it("never lets anyone write somebody else's membership", async () => {
    await seedCrib(environment());
    const db = signedInAs(environment(), playerUid).firestore();

    await assertFails(
      setDoc(doc(db, membership(strangerUid)), newMembership(strangerUid, "player", inviteCode)),
    );
  });

  it("lets a member change only their own name and photo", async () => {
    await seedCrib(environment());
    const db = signedInAs(environment(), playerUid).firestore();

    await assertSucceeds(updateDoc(doc(db, membership(playerUid)), { displayName: "Clover" }));
    await assertFails(updateDoc(doc(db, membership(playerUid)), { role: "owner" }));
    await assertFails(updateDoc(doc(db, membership(ownerUid)), { displayName: "Clover" }));
  });

  it("lets a player leave and the owner remove players, but never the owner go", async () => {
    await seedCrib(environment());
    const owner = signedInAs(environment(), ownerUid).firestore();
    const player = signedInAs(environment(), playerUid).firestore();

    await assertFails(deleteDoc(doc(player, membership(ownerUid))));
    await assertFails(deleteDoc(doc(owner, membership(ownerUid))));
    await assertSucceeds(deleteDoc(doc(owner, membership(playerUid))));
    await seedCrib(environment());
    await assertSucceeds(deleteDoc(doc(player, membership(playerUid))));
  });

  it("lists someone's own memberships across cribs, and nobody else's", async () => {
    await seedCrib(environment());
    const db = signedInAs(environment(), playerUid).firestore();
    const memberships = collectionGroup(db, "members");

    await assertSucceeds(getDocs(query(memberships, where("uid", "==", playerUid))));
    await assertFails(getDocs(query(memberships, where("uid", "==", ownerUid))));
    await assertFails(getDocs(memberships));
  });
});
