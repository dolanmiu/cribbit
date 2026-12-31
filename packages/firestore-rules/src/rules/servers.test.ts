import { assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { describe, it } from "vitest";

import { collections, serverPath } from "@punktown/models";

import { seed, yesterday } from "../fixtures";
import {
  ownerUid,
  signedInAs,
  signedInAsServer,
  useRulesTestEnvironment,
} from "../rulesTestEnvironment";

const entry = () => ({ startedAt: serverTimestamp(), heartbeatAt: serverTimestamp() });

describe("servers", () => {
  const environment = useRulesTestEnvironment();

  it("lets PunkTown's servers write themselves in, beat and see each other, and nobody else", async () => {
    const server = signedInAsServer(environment()).firestore();
    const person = signedInAs(environment(), ownerUid).firestore();

    await assertFails(setDoc(doc(person, serverPath("s2")), entry()));
    await assertFails(setDoc(doc(server, serverPath("s1")), { ...entry(), startedAt: yesterday }));
    await assertFails(setDoc(doc(server, serverPath("s1")), { ...entry(), name: "Big one" }));
    await assertSucceeds(setDoc(doc(server, serverPath("s1")), entry()));

    await assertSucceeds(
      updateDoc(doc(server, serverPath("s1")), { heartbeatAt: serverTimestamp() }),
    );
    await assertFails(updateDoc(doc(server, serverPath("s1")), { heartbeatAt: yesterday }));
    await assertFails(updateDoc(doc(server, serverPath("s1")), { startedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(person, serverPath("s1")), { heartbeatAt: serverTimestamp() }));

    await assertSucceeds(getDocs(collection(server, collections.servers)));
    await assertFails(getDocs(collection(person, collections.servers)));
  });

  it("lets any of the servers clear one away, and nobody else", async () => {
    await seed(environment(), {
      [serverPath("gone")]: { startedAt: yesterday, heartbeatAt: yesterday },
    });

    await assertFails(
      deleteDoc(doc(signedInAs(environment(), ownerUid).firestore(), serverPath("gone"))),
    );
    await assertSucceeds(
      deleteDoc(doc(signedInAsServer(environment()).firestore(), serverPath("gone"))),
    );
  });
});
