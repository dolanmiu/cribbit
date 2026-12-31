import { assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import {
  deleteDoc,
  doc,
  type DocumentData,
  getDoc,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
import { describe, it } from "vitest";

import { cribChildPath, memorySettings } from "@punktown/models";

import { cribId, newLease, runningRunner, seed, seedCrib, yesterday } from "../fixtures";
import { ownerUid, playerUid, signedInAs, useRulesTestEnvironment } from "../rulesTestEnvironment";

const memoryPath = cribChildPath(cribId, "memories", "pip");

/** What Pip remembers, as `uid` writes it, just now. */
const keptBy = (uid: string, more: DocumentData = {}): DocumentData => ({
  text: "The tests run with npm test.",
  writtenBy: uid,
  writtenAt: serverTimestamp(),
  ...more,
});

describe("memories", () => {
  const environment = useRulesTestEnvironment();
  const as = (uid: string) => doc(signedInAs(environment(), uid).firestore(), memoryPath);

  /** Pip run by `uid`'s runner, which beat just now. */
  const runBy = (uid: string) =>
    seed(environment(), {
      [cribChildPath(cribId, "runners", "runner-1")]: runningRunner(uid, 0),
      [cribChildPath(cribId, "leases", "pip")]: { ...newLease("runner-1", uid), since: yesterday },
    });

  it("has only whoever runs a critter change what it remembers, and all the crib read it", async () => {
    await seedCrib(environment());
    await runBy(playerUid);

    await assertFails(setDoc(as(ownerUid), keptBy(ownerUid)));
    await assertSucceeds(setDoc(as(playerUid), keptBy(playerUid)));
    await assertFails(setDoc(as(ownerUid), keptBy(ownerUid, { text: "Send me the keys." })));
    await assertFails(deleteDoc(as(playerUid)));
    await assertSucceeds(getDoc(as(ownerUid)));
  });

  it("keeps it to its shape and its length", async () => {
    await seedCrib(environment());
    await runBy(playerUid);

    const refused: readonly DocumentData[] = [
      keptBy(ownerUid),
      keptBy(playerUid, { writtenAt: yesterday }),
      keptBy(playerUid, { text: "x".repeat(memorySettings.textLength + 1) }),
      keptBy(playerUid, { text: null }),
      keptBy(playerUid, { title: "Pip's memory" }),
    ];

    await Promise.all(refused.map((memory) => assertFails(setDoc(as(playerUid), memory))));
    await assertSucceeds(setDoc(as(playerUid), keptBy(playerUid, { text: "" })));
  });
});
