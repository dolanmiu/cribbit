import { assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import {
  collection,
  deleteDoc,
  doc,
  type DocumentData,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { beforeEach, describe, it } from "vitest";

import { cribChildPath, hireDocumentId, hireSettings } from "@punktown/models";

import {
  cribId,
  newCritter,
  newLease,
  runningRunner,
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

const hirePath = cribChildPath(cribId, "hires", hireDocumentId("pip", "bramble"));

const yes = { agrees: true, why: "It's just my sort of work." };
const no = { agrees: false, why: "I've enough on." };

/** `uid` suggesting that Bramble looks after the bills for Pip. */
const offering = (uid: string, more: DocumentData = {}): DocumentData => ({
  offerId: "offer-1",
  manager: "pip",
  hired: "bramble",
  job: "Look after the bills.",
  managerAnswer: null,
  hiredAnswer: null,
  offeredBy: uid,
  offeredAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
  ...more,
});

const saying = (side: "managerAnswer" | "hiredAnswer", answer: DocumentData): DocumentData => ({
  [side]: answer,
  updatedAt: serverTimestamp(),
});

/** The owner runs Pip, the manager, and the other player runs Bramble. */
describe("hires", () => {
  const environment = useRulesTestEnvironment();
  const as = (uid: string, path = hirePath) =>
    doc(signedInAs(environment(), uid).firestore(), path);
  const offered = (more: DocumentData = {}) =>
    seed(environment(), {
      [hirePath]: offering(ownerUid, { offeredAt: yesterday, updatedAt: yesterday, ...more }),
    });

  beforeEach(async () => {
    await seedCrib(environment());
    await seed(environment(), {
      [cribChildPath(cribId, "critters", "pip")]: newCritter(),
      [cribChildPath(cribId, "critters", "bramble")]: newCritter(),
      [cribChildPath(cribId, "runners", "owners")]: runningRunner(ownerUid, 0),
      [cribChildPath(cribId, "runners", "players")]: runningRunner(playerUid, 0),
      [cribChildPath(cribId, "leases", "pip")]: {
        ...newLease("owners", ownerUid),
        since: yesterday,
      },
      [cribChildPath(cribId, "leases", "bramble")]: {
        ...newLease("players", playerUid),
        since: yesterday,
      },
    });
  });

  it("lets anyone in the town suggest one, for the whole town to read", async () => {
    await assertFails(setDoc(as(strangerUid), offering(strangerUid)));
    await assertFails(setDoc(as(playerUid), offering(ownerUid)));
    await assertSucceeds(setDoc(as(playerUid), offering(playerUid)));

    const hires = (uid: string) =>
      getDocs(
        collection(signedInAs(environment(), uid).firestore(), cribChildPath(cribId, "hires")),
      );

    await assertSucceeds(hires(playerUid));
    await assertFails(hires(strangerUid));
  });

  it("has a critter agree as it makes an offer, but only for itself", async () => {
    await assertFails(setDoc(as(ownerUid), offering(ownerUid, { hiredAnswer: yes })));
    await assertFails(setDoc(as(playerUid), offering(playerUid, { managerAnswer: yes })));
    await assertFails(setDoc(as(ownerUid), offering(ownerUid, { managerAnswer: no })));
    await assertSucceeds(setDoc(as(ownerUid), offering(ownerUid, { managerAnswer: yes })));
  });

  it("is between two critters of the town, under both their ids", async () => {
    const between = (manager: string, hired: string) =>
      setDoc(
        as(ownerUid, cribChildPath(cribId, "hires", hireDocumentId(manager, hired))),
        offering(ownerUid, { manager, hired }),
      );

    await assertFails(between("pip", "pip"));
    await assertFails(between("pip", "nobody"));
    await assertFails(
      setDoc(as(ownerUid), offering(ownerUid, { manager: "bramble", hired: "pip" })),
    );
    await assertSucceeds(between("bramble", "pip"));
  });

  it("holds each to its size, with a job to do", async () => {
    await assertFails(setDoc(as(ownerUid), offering(ownerUid, { job: "" })));
    await assertFails(
      setDoc(as(ownerUid), offering(ownerUid, { job: "a".repeat(hireSettings.jobLength + 1) })),
    );
    await offered();
    await assertFails(
      updateDoc(
        as(playerUid),
        saying("hiredAnswer", { ...yes, why: "a".repeat(hireSettings.whyLength + 1) }),
      ),
    );
  });

  it("has each side answered only by whoever runs that critter, once", async () => {
    await offered();

    await assertFails(updateDoc(as(ownerUid), saying("hiredAnswer", yes)));
    await assertFails(updateDoc(as(playerUid), saying("managerAnswer", yes)));
    await assertFails(
      updateDoc(as(playerUid), { ...saying("hiredAnswer", yes), job: "Do it all." }),
    );
    await assertSucceeds(updateDoc(as(playerUid), saying("hiredAnswer", no)));
    await assertFails(updateDoc(as(playerUid), saying("hiredAnswer", yes)));
    await assertSucceeds(updateDoc(as(ownerUid), saying("managerAnswer", yes)));
  });

  it("can be offered again, and ended by anyone in the town", async () => {
    await offered({ managerAnswer: yes, hiredAnswer: no });
    await assertSucceeds(setDoc(as(playerUid), offering(playerUid, { offerId: "offer-2" })));

    await assertFails(deleteDoc(as(strangerUid)));
    await assertSucceeds(deleteDoc(as(playerUid)));
  });
});
