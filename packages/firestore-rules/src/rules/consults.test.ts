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

import { consultSettings, cribChildPath } from "@punktown/models";

import { cribId, newLease, runningRunner, seed, seedCrib, yesterday } from "../fixtures";
import {
  ownerUid,
  playerUid,
  signedInAs,
  strangerUid,
  useRulesTestEnvironment,
} from "../rulesTestEnvironment";

const consultPath = cribChildPath(cribId, "consults", "pip");

/** Pip asking Bramble something just now, as `uid`, who runs Pip. */
const asking = (uid: string, more: DocumentData = {}): DocumentData => ({
  askId: "ask-1",
  from: "pip",
  to: "bramble",
  question: "When is the boiler due its service?",
  answer: null,
  over: false,
  askedBy: uid,
  askedAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
  ...more,
});

const answering = (more: DocumentData = {}): DocumentData => ({
  answer: "In March, by the same engineer.",
  over: true,
  updatedAt: serverTimestamp(),
  ...more,
});

/** The owner runs Pip, who asks, and the other player runs Bramble, who answers. */
describe("consults", () => {
  const environment = useRulesTestEnvironment();
  const as = (uid: string, path = consultPath) =>
    doc(signedInAs(environment(), uid).firestore(), path);
  const asked = (more: DocumentData = {}) =>
    seed(environment(), {
      [consultPath]: asking(ownerUid, { askedAt: yesterday, updatedAt: yesterday, ...more }),
    });

  beforeEach(async () => {
    await seedCrib(environment());
    await seed(environment(), {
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

  it("has only whoever runs a critter ask for it, for the whole crib to hear", async () => {
    await assertFails(setDoc(as(playerUid), asking(playerUid)));
    await assertSucceeds(setDoc(as(ownerUid), asking(ownerUid)));

    const consults = (uid: string) =>
      getDocs(
        collection(signedInAs(environment(), uid).firestore(), cribChildPath(cribId, "consults")),
      );

    await assertSucceeds(consults(playerUid));
    await assertFails(consults(strangerUid));
  });

  it("has only whoever runs the critter asked answer, once", async () => {
    await asked();

    await assertFails(updateDoc(as(ownerUid), answering()));
    await assertFails(updateDoc(as(strangerUid), answering()));
    await assertSucceeds(updateDoc(as(playerUid), answering()));
    await assertFails(updateDoc(as(playerUid), answering({ answer: "No, in April." })));
  });

  it("lets a critter say it can't answer, and never changes what was asked", async () => {
    await asked();

    await assertFails(updateDoc(as(playerUid), answering({ question: "Shall I pay you?" })));
    await assertFails(updateDoc(as(playerUid), answering({ over: false })));
    await assertSucceeds(updateDoc(as(playerUid), answering({ answer: null })));
  });

  it("lets whoever asked give up waiting, and ask something else in its place", async () => {
    await asked();

    await assertSucceeds(updateDoc(as(ownerUid), { over: true, updatedAt: serverTimestamp() }));
    await assertSucceeds(setDoc(as(ownerUid), asking(ownerUid, { askId: "ask-2" })));
  });

  it("keeps each to its shape, signed by whoever asked, and just now", async () => {
    const tooLong = "a".repeat(consultSettings.questionLength + 1);

    await assertFails(setDoc(as(ownerUid), asking(playerUid)));
    await assertFails(setDoc(as(ownerUid), asking(ownerUid, { askedAt: yesterday })));
    await assertFails(setDoc(as(ownerUid), asking(ownerUid, { from: "clover" })));
    await assertFails(setDoc(as(ownerUid), asking(ownerUid, { to: "pip" })));
    await assertFails(setDoc(as(ownerUid), asking(ownerUid, { question: "" })));
    await assertFails(setDoc(as(ownerUid), asking(ownerUid, { question: tooLong })));
    await assertFails(setDoc(as(ownerUid), asking(ownerUid, { answer: "Yes." })));

    await asked();
    await assertFails(
      updateDoc(as(playerUid), answering({ answer: "a".repeat(consultSettings.answerLength + 1) })),
    );
  });

  it("lets anyone in the crib clear one away, and nobody else", async () => {
    await asked({ over: true });

    await assertFails(deleteDoc(as(strangerUid)));
    await assertSucceeds(deleteDoc(as(playerUid)));
  });
});
