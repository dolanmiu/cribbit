import { assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import { doc, getDoc, serverTimestamp, setDoc, Timestamp, updateDoc } from "firebase/firestore";
import { describe, it } from "vitest";

import { userPath } from "@punktown/models";

import {
  ownerUid,
  signedInAs,
  strangerUid,
  useRulesTestEnvironment,
} from "../rulesTestEnvironment";

const profile = { displayName: "Owner", photoUrl: null, createdAt: serverTimestamp() };

describe("users", () => {
  const environment = useRulesTestEnvironment();

  it("lets someone write and read their own account", async () => {
    const db = signedInAs(environment(), ownerUid).firestore();

    await assertSucceeds(setDoc(doc(db, userPath(ownerUid)), profile));
    await assertSucceeds(getDoc(doc(db, userPath(ownerUid))));
    await assertSucceeds(updateDoc(doc(db, userPath(ownerUid)), { displayName: "Renamed" }));
  });

  it("keeps everyone else out of an account", async () => {
    const owner = signedInAs(environment(), ownerUid).firestore();
    const stranger = signedInAs(environment(), strangerUid).firestore();

    await assertSucceeds(setDoc(doc(owner, userPath(ownerUid)), profile));
    await assertFails(getDoc(doc(stranger, userPath(ownerUid))));
    await assertFails(setDoc(doc(stranger, userPath(ownerUid)), profile));
    await assertFails(
      getDoc(doc(environment().unauthenticatedContext().firestore(), userPath(ownerUid))),
    );
  });

  it("refuses an account that strays from its schema or dates itself", async () => {
    const db = signedInAs(environment(), ownerUid).firestore();
    const ref = doc(db, userPath(ownerUid));

    await assertFails(setDoc(ref, { ...profile, admin: true }));
    await assertFails(setDoc(ref, { ...profile, displayName: "x".repeat(81) }));
    await assertFails(setDoc(ref, { ...profile, createdAt: Timestamp.fromMillis(0) }));
  });
});
