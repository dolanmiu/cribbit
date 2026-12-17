import { assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import { doc, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { describe, it } from "vitest";

import { cribChildPath } from "@cribbit/models";

import { cribId, newTask, seed, seedCrib, storedTask } from "../fixtures";
import { playerUid, signedInAs, useRulesTestEnvironment } from "../rulesTestEnvironment";

const taskPath = (id: string) => cribChildPath(cribId, "tasks", id);

describe("what a task asks of its critter", () => {
  const environment = useRulesTestEnvironment();

  it("keeps the agent a task asks for as it was queued asking for it", async () => {
    await seedCrib(environment());
    const db = signedInAs(environment(), playerUid).firestore();
    const ref = doc(db, taskPath("t2"));

    await assertFails(setDoc(ref, newTask(playerUid, { agent: "a".repeat(33) })));
    await assertSucceeds(setDoc(ref, newTask(playerUid, { agent: "codex" })));
    await assertFails(updateDoc(ref, { agent: "claude", updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(ref, { agent: null, updatedAt: serverTimestamp() }));
    await assertSucceeds(updateDoc(ref, { state: "active", updatedAt: serverTimestamp() }));
  });

  it("fills in that a task stored before it could ask for an agent leaves it to the checkout", async () => {
    await seedCrib(environment());
    const older = Object.entries(storedTask("queued")).filter(([key]) => key !== "agent");
    await seed(environment(), { [taskPath("t1")]: Object.fromEntries(older) });
    const ref = doc(signedInAs(environment(), playerUid).firestore(), taskPath("t1"));

    await assertFails(updateDoc(ref, { state: "active", updatedAt: serverTimestamp() }));
    await assertFails(
      updateDoc(ref, { state: "active", updatedAt: serverTimestamp(), agent: "codex" }),
    );
    await assertSucceeds(
      updateDoc(ref, { state: "active", updatedAt: serverTimestamp(), agent: null }),
    );
  });

  it("keeps a question to look into a question, and a change a change", async () => {
    await seedCrib(environment());
    const db = signedInAs(environment(), playerUid).firestore();
    const ref = doc(db, taskPath("t2"));

    await assertFails(setDoc(ref, newTask(playerUid, { scout: "yes" })));
    await assertSucceeds(setDoc(ref, newTask(playerUid, { scout: true })));
    await assertFails(updateDoc(ref, { scout: false, updatedAt: serverTimestamp() }));
    await assertSucceeds(updateDoc(ref, { state: "active", updatedAt: serverTimestamp() }));
  });

  it("lets a task ask for a pull request as it's queued, and never changes it", async () => {
    await seedCrib(environment());
    const db = signedInAs(environment(), playerUid).firestore();
    const ref = doc(db, taskPath("t2"));

    await assertFails(setDoc(ref, newTask(playerUid, { pullRequest: "yes" })));
    await assertSucceeds(setDoc(ref, newTask(playerUid, { pullRequest: true })));
    await assertFails(updateDoc(ref, { pullRequest: false, updatedAt: serverTimestamp() }));
    await assertSucceeds(updateDoc(ref, { state: "active", updatedAt: serverTimestamp() }));
  });

  it("fills in that a task stored before pull requests leaves its work where it's done", async () => {
    await seedCrib(environment());
    const older = Object.entries(storedTask("queued")).filter(([key]) => key !== "pullRequest");
    await seed(environment(), { [taskPath("t1")]: Object.fromEntries(older) });
    const ref = doc(signedInAs(environment(), playerUid).firestore(), taskPath("t1"));

    await assertFails(updateDoc(ref, { state: "active", updatedAt: serverTimestamp() }));
    await assertSucceeds(
      updateDoc(ref, { state: "active", updatedAt: serverTimestamp(), pullRequest: false }),
    );
  });

  it("fills in that a task stored before tasks could only look is a change", async () => {
    await seedCrib(environment());
    const older = Object.entries(storedTask("queued")).filter(([key]) => key !== "scout");
    await seed(environment(), { [taskPath("t1")]: Object.fromEntries(older) });
    const ref = doc(signedInAs(environment(), playerUid).firestore(), taskPath("t1"));

    await assertFails(updateDoc(ref, { state: "active", updatedAt: serverTimestamp() }));
    await assertFails(
      updateDoc(ref, { state: "active", updatedAt: serverTimestamp(), scout: true }),
    );
    await assertSucceeds(
      updateDoc(ref, { state: "active", updatedAt: serverTimestamp(), scout: false }),
    );
  });
});
