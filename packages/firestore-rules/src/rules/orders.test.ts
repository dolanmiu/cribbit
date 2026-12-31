import { assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import {
  deleteDoc,
  doc,
  type DocumentData,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { describe, it } from "vitest";

import { cribChildPath, cribPath } from "@punktown/models";

import { cribId, newCrib, newLease, runningRunner, seed, seedCrib, yesterday } from "../fixtures";
import {
  ownerUid,
  playerUid,
  serverUid,
  signedInAs,
  signedInAsServer,
  strangerUid,
  useRulesTestEnvironment,
} from "../rulesTestEnvironment";

const orderPath = cribChildPath(cribId, "orders", "pip");
const leasePath = cribChildPath(cribId, "leases", "pip");

/** Pip sent to watch the television, by `uid`, just now. */
const toWatch = (uid: string, more: DocumentData = {}): DocumentData => ({
  furnitureId: "tv-1",
  errand: "fun",
  givenBy: uid,
  givenAt: serverTimestamp(),
  startedAt: null,
  minutes: null,
  ...more,
});

/** The crib, with Pip's lease held by `uid`'s live runner. */
const seedRunning = async (
  environment: Parameters<typeof seedCrib>[0],
  uid: string,
  hosting: "local" | "hosted" = "local",
) => {
  await seedCrib(environment);
  await seed(environment, {
    [cribPath(cribId)]: {
      ...newCrib(ownerUid),
      hosting,
      createdAt: yesterday,
      clock: { minute: 580, speed: "play", setAt: yesterday, keptAt: yesterday },
    },
    [cribChildPath(cribId, "runners", "runner-1")]: {
      ...runningRunner(uid),
      kind: uid === serverUid ? "server" : "browser",
    },
    [leasePath]: { ...newLease("runner-1", uid), since: yesterday },
  });
};

/** Pip sent to watch by the owner yesterday, waiting to set off. */
const waiting = { ...toWatch(ownerUid), givenAt: yesterday };

describe("sending critters somewhere", () => {
  const environment = useRulesTestEnvironment();

  it("lets any member send a critter, as themselves, just now, to wait for its runner", async () => {
    await seedRunning(environment(), playerUid);
    const owner = signedInAs(environment(), ownerUid).firestore();
    const stranger = signedInAs(environment(), strangerUid).firestore();

    await assertFails(setDoc(doc(owner, orderPath), toWatch(playerUid)));
    await assertFails(setDoc(doc(owner, orderPath), toWatch(ownerUid, { givenAt: yesterday })));
    await assertFails(setDoc(doc(owner, orderPath), toWatch(ownerUid, { startedAt: 580 })));
    await assertFails(setDoc(doc(owner, orderPath), toWatch(ownerUid, { errand: "dance" })));
    await assertFails(setDoc(doc(stranger, orderPath), toWatch(strangerUid)));
    await assertSucceeds(setDoc(doc(owner, orderPath), toWatch(ownerUid)));
    await assertSucceeds(getDoc(doc(owner, orderPath)));
    // A new order writes over the last.
    await assertSucceeds(setDoc(doc(owner, orderPath), toWatch(ownerUid, { errand: "comfort" })));
  });

  it("lets only the critter's runner set it off, once, filling in only when and for how long", async () => {
    await seedRunning(environment(), playerUid);
    await seed(environment(), { [orderPath]: waiting });
    const runner = signedInAs(environment(), playerUid).firestore();
    const owner = signedInAs(environment(), ownerUid).firestore();

    await assertFails(updateDoc(doc(owner, orderPath), { startedAt: 580, minutes: 30 }));
    await assertFails(
      updateDoc(doc(runner, orderPath), { startedAt: 580, minutes: 30, furnitureId: "tv-2" }),
    );
    await assertFails(updateDoc(doc(runner, orderPath), { startedAt: 580, minutes: -1 }));
    await assertSucceeds(updateDoc(doc(runner, orderPath), { startedAt: 580, minutes: 30 }));
    await assertFails(updateDoc(doc(runner, orderPath), { startedAt: 600, minutes: 30 }));
  });

  it("lets PunkTown's server set off a critter it holds, and a member call one back", async () => {
    await seedRunning(environment(), serverUid, "hosted");
    await seed(environment(), { [orderPath]: waiting });
    const server = signedInAsServer(environment()).firestore();
    const owner = signedInAs(environment(), ownerUid).firestore();

    await assertFails(setDoc(doc(server, orderPath), toWatch(serverUid)));
    await assertSucceeds(updateDoc(doc(server, orderPath), { startedAt: 580, minutes: 0 }));
    await assertSucceeds(deleteDoc(doc(owner, orderPath)));
  });
});
