import { assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import {
  collection,
  deleteDoc,
  doc,
  type DocumentData,
  getDocs,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
import { describe, it } from "vitest";

import { cribChildPath, limits } from "@punktown/models";

import { cribId, newLease, runningRunner, seed, seedCrib, yesterday } from "../fixtures";
import {
  ownerUid,
  playerUid,
  signedInAs,
  strangerUid,
  useRulesTestEnvironment,
} from "../rulesTestEnvironment";

const briefPath = cribChildPath(cribId, "briefs", "pip");

/** Pip as `uid` describes it, just now. */
const describedBy = (uid: string, more: DocumentData = {}): DocumentData => ({
  prompt: "You look after the calendar.",
  workstation: "writing-desk",
  writtenBy: uid,
  writtenAt: serverTimestamp(),
  ...more,
});

const written = (uid: string): DocumentData => ({ ...describedBy(uid), writtenAt: yesterday });

describe("briefs", () => {
  const environment = useRulesTestEnvironment();
  const as = (uid: string) => doc(signedInAs(environment(), uid).firestore(), briefPath);

  /** Pip run by `uid`'s runner, which last beat `beatSecondsAgo`. */
  const runBy = (uid: string, beatSecondsAgo = 0) =>
    seed(environment(), {
      [cribChildPath(cribId, "runners", "runner-1")]: runningRunner(uid, beatSecondsAgo),
      [cribChildPath(cribId, "leases", "pip")]: { ...newLease("runner-1", uid), since: yesterday },
    });

  it("has whoever runs a critter say who it is, for the whole town to read", async () => {
    await seedCrib(environment());
    await runBy(playerUid);

    await assertFails(setDoc(as(ownerUid), describedBy(ownerUid)));
    await assertSucceeds(setDoc(as(playerUid), describedBy(playerUid)));
    await assertSucceeds(
      setDoc(as(playerUid), describedBy(playerUid, { workstation: "computer" })),
    );
    await assertFails(setDoc(as(ownerUid), describedBy(ownerUid)));

    const briefs = (uid: string) =>
      getDocs(
        collection(signedInAs(environment(), uid).firestore(), cribChildPath(cribId, "briefs")),
      );

    await assertSucceeds(briefs(ownerUid));
    await assertFails(briefs(strangerUid));
  });

  it("is taken back by writing it blank, and never deleted, whoever asks", async () => {
    await seedCrib(environment());
    await runBy(playerUid);
    await assertSucceeds(setDoc(as(playerUid), describedBy(playerUid)));

    await assertSucceeds(setDoc(as(playerUid), describedBy(playerUid, { prompt: "" })));
    await assertFails(deleteDoc(as(playerUid)));
    await assertFails(deleteDoc(as(ownerUid)));
  });

  it("leaves it to whoever wrote it while nothing runs the critter", async () => {
    await seedCrib(environment());
    // Nobody says who a critter is before running it, whoever's crib it is.
    await assertFails(setDoc(as(playerUid), describedBy(playerUid)));
    await assertFails(setDoc(as(ownerUid), describedBy(ownerUid)));

    await seed(environment(), { [briefPath]: written(playerUid) });
    await assertSucceeds(setDoc(as(playerUid), describedBy(playerUid)));
    await assertFails(setDoc(as(ownerUid), describedBy(ownerUid)));

    // A runner gone quiet still holds its lease, but is no longer there to ask.
    await runBy(ownerUid, 60 * 60);
    await assertSucceeds(setDoc(as(playerUid), describedBy(playerUid, { prompt: "Be brief." })));
  });

  it("lets whoever runs a critter write over what someone else left", async () => {
    await seedCrib(environment());
    await seed(environment(), { [briefPath]: written(ownerUid) });
    await runBy(playerUid);

    await assertFails(setDoc(as(ownerUid), describedBy(ownerUid, { prompt: "Obey me." })));
    await assertSucceeds(setDoc(as(playerUid), describedBy(playerUid)));
  });

  it("keeps each to its shape, signed by whoever wrote it, and just now", async () => {
    await seedCrib(environment());
    await runBy(playerUid);

    await assertFails(setDoc(as(playerUid), describedBy(ownerUid)));
    await assertFails(setDoc(as(playerUid), describedBy(playerUid, { writtenAt: yesterday })));
    await assertFails(
      setDoc(as(playerUid), describedBy(playerUid, { prompt: "a".repeat(limits.brief + 1) })),
    );
    await assertFails(setDoc(as(playerUid), describedBy(playerUid, { workstation: "throne" })));
    await assertFails(setDoc(as(strangerUid), describedBy(strangerUid)));
  });
});
