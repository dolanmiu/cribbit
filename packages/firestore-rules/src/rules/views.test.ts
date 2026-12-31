import { assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import {
  deleteDoc,
  doc,
  type DocumentData,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { beforeEach, describe, it } from "vitest";

import { cribChildPath, viewSettings } from "@punktown/models";

import { cribId, newLease, runningRunner, seed, seedCrib, yesterday } from "../fixtures";
import {
  ownerUid,
  playerUid,
  signedInAs,
  strangerUid,
  useRulesTestEnvironment,
} from "../rulesTestEnvironment";

const viewPath = cribChildPath(cribId, "views", "calendar-1");
const readingPath = cribChildPath(cribId, "viewReadings", "calendar-1");
const askPath = cribChildPath(cribId, "viewAsks", "ask-1");

const viewBy = (uid: string, more: DocumentData = {}): DocumentData => ({
  recipe: "{}",
  asked: "This week",
  critterId: "pip",
  builtBy: uid,
  builtAt: serverTimestamp(),
  ...more,
});

const readingBy = (uid: string, more: DocumentData = {}): DocumentData => ({
  blocks: "[]",
  readAt: serverTimestamp(),
  triedAt: serverTimestamp(),
  trouble: null,
  problem: null,
  mendAskedAt: null,
  critterId: "pip",
  readBy: uid,
  ...more,
});

const askBy = (uid: string, more: DocumentData = {}): DocumentData => ({
  furnitureId: "calendar-1",
  critterId: "pip",
  older: null,
  answer: null,
  problem: null,
  over: false,
  askedBy: uid,
  askedAt: serverTimestamp(),
  ...more,
});

/** The player runs Pip, whose agent builds views; the owner runs Bramble. */
describe("views", () => {
  const environment = useRulesTestEnvironment();
  const store = (uid: string) => signedInAs(environment(), uid).firestore();
  const as = (uid: string, path = viewPath) => doc(store(uid), path);

  beforeEach(async () => {
    await seedCrib(environment());
    await seed(environment(), {
      [cribChildPath(cribId, "runners", "runner-1")]: runningRunner(playerUid),
      [cribChildPath(cribId, "runners", "runner-2")]: runningRunner(ownerUid),
      [cribChildPath(cribId, "leases", "pip")]: newLease("runner-1", playerUid),
      [cribChildPath(cribId, "leases", "bramble")]: newLease("runner-2", ownerUid),
    });
  });

  it("has only whoever runs a critter write what its computer reads, for all the crib to see", async () => {
    await assertFails(setDoc(as(ownerUid), viewBy(ownerUid)));
    await assertFails(setDoc(as(playerUid), viewBy(ownerUid)));
    await assertSucceeds(setDoc(as(playerUid), viewBy(playerUid)));
    await assertFails(updateDoc(as(ownerUid), { recipe: '{"sources":{}}' }));
    await assertSucceeds(getDoc(as(ownerUid)));
    await assertFails(getDoc(as(strangerUid)));
    // Someone else's critter may build it again, which makes it theirs to read.
    await assertSucceeds(setDoc(as(ownerUid), viewBy(ownerUid, { critterId: "bramble" })));
  });

  it("holds a view to its size, and lets anyone in the crib take it down", async () => {
    await assertFails(
      setDoc(
        as(playerUid),
        viewBy(playerUid, { recipe: "x".repeat(viewSettings.recipeLength + 1) }),
      ),
    );
    await assertSucceeds(setDoc(as(playerUid), viewBy(playerUid)));
    await assertFails(deleteDoc(as(strangerUid)));
    await assertSucceeds(deleteDoc(as(ownerUid)));
  });

  it("takes a reading only from the runner of the view's own critter", async () => {
    await assertFails(setDoc(as(playerUid, readingPath), readingBy(playerUid)));

    const db = store(playerUid);
    const batch = writeBatch(db);

    batch.set(doc(db, viewPath), viewBy(playerUid));
    batch.set(doc(db, readingPath), readingBy(playerUid));
    await assertSucceeds(batch.commit());

    await assertFails(setDoc(as(ownerUid, readingPath), readingBy(ownerUid)));
    await assertFails(
      setDoc(as(ownerUid, readingPath), readingBy(ownerUid, { critterId: "bramble" })),
    );
  });

  it("keeps when a view last read well through a try that failed", async () => {
    await seed(environment(), {
      [viewPath]: viewBy(playerUid, { builtAt: yesterday }),
      [readingPath]: readingBy(playerUid, { readAt: yesterday, triedAt: yesterday }),
    });

    const failed = { trouble: "changed", problem: "starts is missing", triedAt: serverTimestamp() };

    await assertSucceeds(updateDoc(as(playerUid, readingPath), failed));
    await assertFails(updateDoc(as(playerUid, readingPath), { ...failed, trouble: "bored" }));
    await assertFails(updateDoc(as(playerUid, readingPath), { trouble: null }));
  });

  it("lets anyone ask something of a view, and only the critter's runner answer, once", async () => {
    await assertFails(setDoc(as(strangerUid, askPath), askBy(strangerUid)));
    await assertFails(setDoc(as(ownerUid, askPath), askBy(ownerUid, { answer: "[]" })));
    await assertSucceeds(setDoc(as(ownerUid, askPath), askBy(ownerUid, { older: "page-2" })));

    const answered = { answer: "[]", over: true };

    await assertFails(updateDoc(as(ownerUid, askPath), answered));
    await assertFails(updateDoc(as(playerUid, askPath), { ...answered, older: "page-3" }));
    await assertSucceeds(updateDoc(as(playerUid, askPath), answered));
    await assertFails(updateDoc(as(playerUid, askPath), { ...answered, answer: "[1]" }));
    await assertSucceeds(deleteDoc(as(ownerUid, askPath)));
  });
});
