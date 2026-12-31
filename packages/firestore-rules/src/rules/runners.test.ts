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

import { cribChildPath, runnerSettings } from "@punktown/models";

import { cribId, newRunner, runningRunner, seed, seedCrib, yesterday } from "../fixtures";
import {
  ownerUid,
  playerUid,
  signedInAs,
  strangerUid,
  useRulesTestEnvironment,
} from "../rulesTestEnvironment";

const runner = (id: string): string => cribChildPath(cribId, "runners", id);
const gone = runnerSettings.staleAfterSeconds + 30;

describe("runners", () => {
  const environment = useRulesTestEnvironment();

  it("lets a member start running the town on their own computer, stamped by the server", async () => {
    await seedCrib(environment());
    const player = signedInAs(environment(), playerUid).firestore();
    const stranger = signedInAs(environment(), strangerUid).firestore();

    await assertSucceeds(setDoc(doc(player, runner("tab-1")), newRunner(playerUid)));
    await assertSucceeds(getDocs(collection(player, cribChildPath(cribId, "runners"))));
    await assertFails(setDoc(doc(player, runner("tab-2")), newRunner(ownerUid)));
    await assertFails(
      setDoc(doc(player, runner("tab-3")), { ...newRunner(playerUid), startedAt: yesterday }),
    );
    await assertFails(
      setDoc(doc(player, runner("tab-4")), { ...newRunner(playerUid), capacity: 0 }),
    );
    await assertFails(setDoc(doc(stranger, runner("tab-5")), newRunner(strangerUid)));
    await assertFails(getDocs(collection(stranger, cribChildPath(cribId, "runners"))));
  });

  it("lets a runner's owner beat its heart, and change nothing else", async () => {
    await seedCrib(environment());
    await seed(environment(), { [runner("tab-1")]: runningRunner(playerUid, 10) });
    const player = doc(signedInAs(environment(), playerUid).firestore(), runner("tab-1"));
    const owner = doc(signedInAs(environment(), ownerUid).firestore(), runner("tab-1"));

    await assertSucceeds(updateDoc(player, { heartbeatAt: serverTimestamp() }));
    await assertFails(updateDoc(player, { heartbeatAt: yesterday }));
    await assertFails(updateDoc(player, { heartbeatAt: serverTimestamp(), capacity: 99 }));
    await assertFails(updateDoc(owner, { heartbeatAt: serverTimestamp() }));
  });

  it("lets anyone clear away a runner that stopped beating, but only its owner a live one", async () => {
    await seedCrib(environment());
    await seed(environment(), {
      [runner("live")]: runningRunner(playerUid, 10),
      [runner("gone")]: runningRunner(playerUid, gone),
      [runner("mine")]: runningRunner(playerUid, 10),
    });
    const owner = signedInAs(environment(), ownerUid).firestore();
    const player = signedInAs(environment(), playerUid).firestore();

    await assertFails(deleteDoc(doc(owner, runner("live"))));
    await assertSucceeds(deleteDoc(doc(owner, runner("gone"))));
    await assertSucceeds(deleteDoc(doc(player, runner("mine"))));
  });
});
