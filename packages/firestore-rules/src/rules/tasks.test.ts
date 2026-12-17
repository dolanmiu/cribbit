import { assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import { doc, serverTimestamp, setDoc, updateDoc, writeBatch } from "firebase/firestore";
import { describe, it } from "vitest";

import { cribChildPath, olderTaskDefaults } from "@cribbit/models";

import {
  cribId,
  newCritter,
  newTask,
  seed,
  seedCrib,
  storedTask,
  withoutReviews,
} from "../fixtures";
import {
  ownerUid,
  playerUid,
  signedInAs,
  strangerUid,
  useRulesTestEnvironment,
} from "../rulesTestEnvironment";

const taskPath = (id: string) => cribChildPath(cribId, "tasks", id);

const report = "Gave the flaky clock test a fixed clock. The suite passes.";

/** A review as `by` makes it, stamped with the server's time. */
const reviewBy = (by: string, verdict = "accepted") => ({
  review: { verdict, by, at: serverTimestamp() },
  updatedAt: serverTimestamp(),
});

describe("tasks and their reviews", () => {
  const environment = useRulesTestEnvironment();

  it("records what the agent said only on the write that ends its task, and keeps it", async () => {
    await seedCrib(environment());
    await seed(environment(), {
      [taskPath("t1")]: storedTask("active"),
      [taskPath("t2")]: storedTask("active"),
    });
    const db = signedInAs(environment(), playerUid).firestore();
    const ended = doc(db, taskPath("t1"));

    await assertFails(updateDoc(ended, { report, updatedAt: serverTimestamp() }));
    await assertSucceeds(updateDoc(ended, { state: "done", report, updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(ended, { report: "Did more.", updatedAt: serverTimestamp() }));
    await assertSucceeds(
      updateDoc(doc(db, taskPath("t2")), {
        state: "failed",
        report: "Stopped before it finished.",
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it("records what the work cost only on the write that ends its task, and keeps it", async () => {
    await seedCrib(environment());
    await seed(environment(), {
      [taskPath("t1")]: storedTask("active"),
      [taskPath("t2")]: storedTask("active"),
    });
    const db = signedInAs(environment(), playerUid).firestore();
    const ended = doc(db, taskPath("t1"));
    const spent = { seconds: 720, tokens: 48_400, cost: { amount: 0.84, currency: "USD" } };

    await assertFails(updateDoc(ended, { spent, updatedAt: serverTimestamp() }));
    await assertFails(
      updateDoc(ended, {
        state: "done",
        report,
        spent: { ...spent, seconds: -1 },
        updatedAt: serverTimestamp(),
      }),
    );
    await assertSucceeds(
      updateDoc(ended, { state: "done", report, spent, updatedAt: serverTimestamp() }),
    );
    await assertFails(
      updateDoc(ended, { spent: { ...spent, tokens: 1 }, updatedAt: serverTimestamp() }),
    );
    await assertSucceeds(
      updateDoc(doc(db, taskPath("t2")), {
        state: "failed",
        report,
        spent: { seconds: 5, tokens: null, cost: null },
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it("lets anyone in the crib look finished work over, once, as themselves", async () => {
    await seedCrib(environment());
    await seed(environment(), {
      [taskPath("done")]: storedTask("done", { report }),
      [taskPath("unsaid")]: storedTask("done"),
      [taskPath("under-way")]: storedTask("active"),
    });
    const player = signedInAs(environment(), playerUid).firestore();
    const owner = signedInAs(environment(), ownerUid).firestore();
    const stranger = signedInAs(environment(), strangerUid).firestore();
    const done = taskPath("done");

    await assertFails(updateDoc(doc(stranger, done), reviewBy(strangerUid)));
    await assertFails(updateDoc(doc(player, done), reviewBy(ownerUid)));
    await assertFails(
      updateDoc(doc(player, done), { ...reviewBy(playerUid), title: "Something else" }),
    );
    await assertFails(updateDoc(doc(player, taskPath("unsaid")), reviewBy(playerUid)));
    await assertFails(updateDoc(doc(player, taskPath("under-way")), reviewBy(playerUid)));
    await assertSucceeds(updateDoc(doc(player, done), reviewBy(playerUid)));
    await assertFails(updateDoc(doc(owner, done), reviewBy(ownerUid, "returned")));
    await assertFails(updateDoc(doc(player, done), { review: null, updatedAt: serverTimestamp() }));
  });

  it("sends work back with a follow-up that names it, in the same write", async () => {
    await seedCrib(environment());
    await seed(environment(), { [taskPath("t1")]: storedTask("done", { report }) });
    const db = signedInAs(environment(), playerUid).firestore();
    const batch = writeBatch(db);

    batch.update(doc(db, taskPath("t1")), reviewBy(playerUid, "returned"));
    batch.set(
      doc(db, taskPath("t2")),
      newTask(playerUid, { title: "Cover the Windows path too", order: 0, followUpOf: "t1" }),
    );

    await assertSucceeds(batch.commit());
    await assertFails(
      updateDoc(doc(db, taskPath("t2")), { followUpOf: null, updatedAt: serverTimestamp() }),
    );
  });

  it("refuses a task that's born reviewed, or follows up on nothing", async () => {
    await seedCrib(environment());
    const db = signedInAs(environment(), playerUid).firestore();

    await assertFails(
      setDoc(
        doc(db, taskPath("t1")),
        newTask(playerUid, {
          review: { verdict: "accepted", by: playerUid, at: serverTimestamp() },
        }),
      ),
    );
    await assertFails(setDoc(doc(db, taskPath("t2")), newTask(playerUid, { followUpOf: "gone" })));
  });

  it("names the critter whose agent queued a task, which must be in the crib and never moves", async () => {
    await seedCrib(environment());
    await seed(environment(), { [cribChildPath(cribId, "critters", "pip")]: newCritter() });
    const db = signedInAs(environment(), playerUid).firestore();

    await assertFails(setDoc(doc(db, taskPath("t1")), newTask(playerUid, { queuedBy: "nobody" })));
    await assertSucceeds(setDoc(doc(db, taskPath("t1")), newTask(playerUid, { queuedBy: "pip" })));
    await assertFails(
      updateDoc(doc(db, taskPath("t1")), { queuedBy: null, updatedAt: serverTimestamp() }),
    );
    await assertSucceeds(
      updateDoc(doc(db, taskPath("t1")), { state: "active", updatedAt: serverTimestamp() }),
    );
  });

  it("keeps the tasks a task waits for as it was queued with them", async () => {
    await seedCrib(environment());
    const db = signedInAs(environment(), playerUid).firestore();
    const ref = doc(db, taskPath("t2"));

    await assertFails(setDoc(ref, newTask(playerUid, { after: ["a", "b", "c", "d", "e", "f"] })));
    await assertSucceeds(setDoc(ref, newTask(playerUid, { after: ["t1"] })));
    await assertFails(updateDoc(ref, { after: [], updatedAt: serverTimestamp() }));
    await assertSucceeds(
      updateDoc(ref, { state: "active", after: ["t1"], updatedAt: serverTimestamp() }),
    );
  });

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

  it("keeps the conversation of work under way once, and only that", async () => {
    await seedCrib(environment());
    await seed(environment(), {
      [taskPath("t1")]: storedTask("queued"),
      [taskPath("t2")]: storedTask("active"),
    });
    const db = signedInAs(environment(), playerUid).firestore();
    const waiting = doc(db, taskPath("t1"));
    const working = doc(db, taskPath("t2"));
    const session = { id: "session-1", agent: "npx -y @zed-industries/codex-acp@0.16" };

    await assertFails(updateDoc(waiting, { session, updatedAt: serverTimestamp() }));
    await assertFails(
      updateDoc(working, { session, title: "Something else", updatedAt: serverTimestamp() }),
    );
    await assertSucceeds(updateDoc(working, { session, updatedAt: serverTimestamp() }));
    await assertFails(
      updateDoc(working, {
        session: { ...session, id: "session-2" },
        updatedAt: serverTimestamp(),
      }),
    );
    await assertSucceeds(
      updateDoc(working, { state: "done", report, updatedAt: serverTimestamp() }),
    );
  });

  it("fills in that a task stored before tasks could wait for others waits for none", async () => {
    await seedCrib(environment());
    const older = Object.entries(storedTask("queued")).filter(([key]) => key !== "after");
    await seed(environment(), { [taskPath("t1")]: Object.fromEntries(older) });
    const ref = doc(signedInAs(environment(), playerUid).firestore(), taskPath("t1"));

    await assertFails(updateDoc(ref, { state: "active", updatedAt: serverTimestamp() }));
    await assertFails(
      updateDoc(ref, { state: "active", updatedAt: serverTimestamp(), after: ["t2"] }),
    );
    await assertSucceeds(
      updateDoc(ref, { state: "active", updatedAt: serverTimestamp(), after: [] }),
    );
  });

  it("lets anyone in the crib tell work under way something, one message at a time", async () => {
    await seedCrib(environment());
    await seed(environment(), {
      [taskPath("t1")]: storedTask("active"),
      [taskPath("t2")]: storedTask("queued"),
    });
    const player = signedInAs(environment(), playerUid).firestore();
    const stranger = signedInAs(environment(), strangerUid).firestore();
    const tell = (by: string) => ({
      message: {
        id: crypto.randomUUID(),
        text: "Use the v2 API instead",
        by,
        at: serverTimestamp(),
      },
      updatedAt: serverTimestamp(),
    });

    await assertFails(updateDoc(doc(player, taskPath("t2")), tell(playerUid)));
    await assertFails(updateDoc(doc(player, taskPath("t1")), tell(ownerUid)));
    await assertFails(updateDoc(doc(stranger, taskPath("t1")), tell(strangerUid)));
    await assertFails(
      updateDoc(doc(player, taskPath("t1")), { ...tell(playerUid), state: "done" }),
    );
    await assertSucceeds(updateDoc(doc(player, taskPath("t1")), tell(playerUid)));
    // Its runner hands it over before another can follow.
    await assertFails(updateDoc(doc(player, taskPath("t1")), tell(playerUid)));

    const owner = signedInAs(environment(), ownerUid).firestore();

    await assertSucceeds(
      updateDoc(doc(owner, taskPath("t1")), { message: null, updatedAt: serverTimestamp() }),
    );
    await assertSucceeds(updateDoc(doc(owner, taskPath("t1")), tell(ownerUid)));
  });

  it("stops work under way once, and keeps who stopped it", async () => {
    await seedCrib(environment());
    await seed(environment(), {
      [taskPath("t1")]: storedTask("blocked"),
      [taskPath("t2")]: storedTask("done", { report }),
    });
    const db = signedInAs(environment(), playerUid).firestore();
    const stopBy = (by: string) => ({
      stop: { by, at: serverTimestamp() },
      updatedAt: serverTimestamp(),
    });

    await assertFails(updateDoc(doc(db, taskPath("t2")), stopBy(playerUid)));
    await assertFails(updateDoc(doc(db, taskPath("t1")), stopBy(ownerUid)));
    await assertSucceeds(updateDoc(doc(db, taskPath("t1")), stopBy(playerUid)));
    await assertFails(updateDoc(doc(db, taskPath("t1")), stopBy(playerUid)));
    await assertFails(
      updateDoc(doc(db, taskPath("t1")), { stop: null, updatedAt: serverTimestamp() }),
    );
    await assertSucceeds(
      updateDoc(doc(db, taskPath("t1")), {
        state: "failed",
        report: "Stopped.",
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it("starts a task with nothing told and nothing stopped", async () => {
    await seedCrib(environment());
    const db = signedInAs(environment(), playerUid).firestore();

    await assertFails(
      setDoc(
        doc(db, taskPath("t1")),
        newTask(playerUid, { stop: { by: playerUid, at: serverTimestamp() } }),
      ),
    );
    await assertFails(
      setDoc(
        doc(db, taskPath("t2")),
        newTask(playerUid, {
          message: { id: "m1", text: "Hi", by: playerUid, at: serverTimestamp() },
        }),
      ),
    );
  });

  it("looks over finished work stored before agents could queue tasks, filling in who asked", async () => {
    await seedCrib(environment());
    const older = Object.entries(storedTask("done", { report })).filter(
      ([key]) => key !== "queuedBy",
    );
    await seed(environment(), { [taskPath("t1")]: Object.fromEntries(older) });
    const ref = doc(signedInAs(environment(), playerUid).firestore(), taskPath("t1"));

    await assertFails(updateDoc(ref, reviewBy(playerUid, "accepted")));
    await assertFails(updateDoc(ref, { ...reviewBy(playerUid, "accepted"), queuedBy: "pip" }));
    await assertSucceeds(updateDoc(ref, { ...reviewBy(playerUid, "accepted"), queuedBy: null }));
  });

  it("moves a task stored before reviews along once the write fills in what it lacks", async () => {
    await seedCrib(environment());
    await seed(environment(), { [taskPath("t1")]: withoutReviews(storedTask("queued")) });
    const db = signedInAs(environment(), playerUid).firestore();
    const ref = doc(db, taskPath("t1"));

    await assertFails(updateDoc(ref, { state: "active", updatedAt: serverTimestamp() }));
    await assertSucceeds(
      updateDoc(ref, { state: "active", updatedAt: serverTimestamp(), ...olderTaskDefaults }),
    );
  });
});
