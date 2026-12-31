import {
  assertFails,
  assertSucceeds,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { doc, getDoc, serverTimestamp, type Timestamp, updateDoc } from "firebase/firestore";
import { describe, it } from "vitest";

import { cribChildPath, cribPath } from "@punktown/models";

import { cribId, seed, seedCrib, storedTask } from "../fixtures";
import { ownerUid, playerUid, signedInAs, useRulesTestEnvironment } from "../rulesTestEnvironment";

const taskPath = (id: string) => cribChildPath(cribId, "tasks", id);

const report = "Gave the flaky clock test a fixed clock. The suite passes.";

/** A review as `by` makes it, asking for the work's pull request to be merged. */
const acceptAndMerge = (by = playerUid, verdict = "accepted", said: string | null = null) => ({
  review: { verdict, by, at: serverTimestamp() },
  merge: { by, at: serverTimestamp(), said },
  updatedAt: serverTimestamp(),
});

/** Seeds the crib, merging accepted work or not, with finished work to review. */
const seedWork = async (
  environment: RulesTestEnvironment,
  mergeOnAccept: boolean,
): Promise<void> => {
  await seedCrib(environment);
  await environment.withSecurityRulesDisabled(async (context) => {
    await updateDoc(doc(context.firestore(), cribPath(cribId)), { mergeOnAccept });
  });
  await seed(environment, {
    [taskPath("pr")]: storedTask("done", { report, pullRequest: true }),
    [taskPath("here")]: storedTask("done", { report }),
    [taskPath("stopped")]: storedTask("failed", { report, pullRequest: true }),
  });
};

describe("merging accepted work's pull request", () => {
  const environment = useRulesTestEnvironment();

  it("lets whoever accepts a pull request's work ask for it to be merged, in a crib that merges", async () => {
    await seedWork(environment(), true);
    const db = signedInAs(environment(), playerUid).firestore();
    const pr = doc(db, taskPath("pr"));

    await assertFails(updateDoc(doc(db, taskPath("here")), acceptAndMerge()));
    await assertFails(updateDoc(doc(db, taskPath("stopped")), acceptAndMerge()));
    await assertFails(updateDoc(pr, acceptAndMerge(playerUid, "returned")));
    await assertFails(updateDoc(pr, acceptAndMerge(playerUid, "accepted", "Merged.")));
    await assertFails(
      updateDoc(pr, {
        merge: { by: playerUid, at: serverTimestamp(), said: null },
        updatedAt: serverTimestamp(),
      }),
    );
    await assertFails(
      updateDoc(pr, {
        ...acceptAndMerge(),
        merge: { by: ownerUid, at: serverTimestamp(), said: null },
      }),
    );
    await assertSucceeds(updateDoc(pr, acceptAndMerge()));
  });

  it("asks nothing of a crib that doesn't merge accepted work, which still accepts it", async () => {
    await seedWork(environment(), false);
    const pr = doc(signedInAs(environment(), playerUid).firestore(), taskPath("pr"));

    await assertFails(updateDoc(pr, acceptAndMerge()));
    await assertSucceeds(
      updateDoc(pr, {
        review: { verdict: "accepted", by: playerUid, at: serverTimestamp() },
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it("lets its runner say once what came of merging it, keeping who asked and when", async () => {
    await seedWork(environment(), true);
    const db = signedInAs(environment(), playerUid).firestore();
    const pr = doc(db, taskPath("pr"));
    await assertSucceeds(updateDoc(pr, acceptAndMerge()));
    const { at } = (await getDoc(pr)).data()?.merge as { at: Timestamp };
    const answer = (said: string, by = playerUid) => ({
      merge: { by, at, said },
      updatedAt: serverTimestamp(),
    });

    await assertFails(updateDoc(pr, answer("Merged.", ownerUid)));
    await assertFails(updateDoc(pr, { ...answer("Merged."), title: "Something else" }));
    await assertSucceeds(updateDoc(pr, answer("Merged.")));
    await assertFails(updateDoc(pr, answer("Merged again.")));
    await assertFails(updateDoc(pr, { merge: null, updatedAt: serverTimestamp() }));
  });

  it("fills in that a task stored before merging has nobody asking", async () => {
    await seedCrib(environment());
    const older = Object.entries(storedTask("queued")).filter(([key]) => key !== "merge");
    await seed(environment(), { [taskPath("t1")]: Object.fromEntries(older) });
    const ref = doc(signedInAs(environment(), playerUid).firestore(), taskPath("t1"));

    await assertFails(updateDoc(ref, { state: "active", updatedAt: serverTimestamp() }));
    await assertSucceeds(
      updateDoc(ref, { state: "active", updatedAt: serverTimestamp(), merge: null }),
    );
  });
});
