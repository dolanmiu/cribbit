import { assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import { deleteDoc, doc, type DocumentData, serverTimestamp, setDoc } from "firebase/firestore";
import { describe, it } from "vitest";

import { cribChildPath, freeWillSettings } from "@punktown/models";

import { cribId, newLease, runningRunner, seed, seedCrib, yesterday } from "../fixtures";
import { ownerUid, playerUid, signedInAs, useRulesTestEnvironment } from "../rulesTestEnvironment";

const freeWillPath = cribChildPath(cribId, "freeWills", "pip");

const whim = { did: "Watching the fish", thought: "They've no deadlines.", atMs: 1 };

/** Pip's free will as `uid` writes it, just now. */
const setBy = (uid: string, more: DocumentData = {}): DocumentData => ({
  dailyLimit: 20,
  calls: 3,
  callsUntilMs: Date.now() + 60_000,
  lately: [whim],
  writtenBy: uid,
  writtenAt: serverTimestamp(),
  ...more,
});

describe("free wills", () => {
  const environment = useRulesTestEnvironment();
  const as = (uid: string) => doc(signedInAs(environment(), uid).firestore(), freeWillPath);

  /** Pip run by `uid`'s runner, which beat just now. */
  const runBy = (uid: string) =>
    seed(environment(), {
      [cribChildPath(cribId, "runners", "runner-1")]: runningRunner(uid, 0),
      [cribChildPath(cribId, "leases", "pip")]: { ...newLease("runner-1", uid), since: yesterday },
    });

  it("has only whoever runs a critter say how much of their agent it may use", async () => {
    await seedCrib(environment());
    await runBy(playerUid);

    await assertFails(setDoc(as(ownerUid), setBy(ownerUid)));
    await assertSucceeds(setDoc(as(playerUid), setBy(playerUid)));
    await assertFails(setDoc(as(ownerUid), setBy(ownerUid, { dailyLimit: 500 })));
    await assertFails(deleteDoc(as(playerUid)));
  });

  it("keeps it to its shape and its limits", async () => {
    await seedCrib(environment());
    await runBy(playerUid);

    const refused: readonly DocumentData[] = [
      setBy(ownerUid),
      setBy(playerUid, { writtenAt: yesterday }),
      setBy(playerUid, { dailyLimit: freeWillSettings.mostDailyLimit + 1 }),
      setBy(playerUid, { dailyLimit: -1 }),
      setBy(playerUid, { calls: 1.5 }),
      setBy(playerUid, {
        lately: Array.from({ length: freeWillSettings.mostKept + 1 }, () => whim),
      }),
    ];

    await Promise.all(refused.map((freeWill) => assertFails(setDoc(as(playerUid), freeWill))));
    await assertSucceeds(setDoc(as(playerUid), setBy(playerUid, { dailyLimit: 0, lately: [] })));
  });
});
