import { assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import {
  doc,
  type DocumentData,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { beforeEach, describe, it } from "vitest";

import { cribChildPath, delegationSettings, hireDocumentId } from "@punktown/models";

import {
  cribId,
  newCritter,
  newLease,
  newTask,
  runningRunner,
  seed,
  seedCrib,
  storedTask,
  yesterday,
} from "../fixtures";
import { ownerUid, playerUid, signedInAs, useRulesTestEnvironment } from "../rulesTestEnvironment";

const taskPath = (id: string) => cribChildPath(cribId, "tasks", id);
const hirePath = cribChildPath(cribId, "hires", hireDocumentId("pip", "bramble"));

const yes = { agrees: true, why: "It's just my sort of work." };

const hire = (more: DocumentData = {}): DocumentData => ({
  offerId: "offer-1",
  manager: "pip",
  hired: "bramble",
  job: "Look after the bills.",
  managerAnswer: yes,
  hiredAnswer: yes,
  offeredBy: ownerUid,
  offeredAt: yesterday,
  updatedAt: yesterday,
  ...more,
});

/** A part of Pip's job, for Bramble, as `uid` shares it out. */
const part = (uid: string, more: DocumentData = {}): DocumentData =>
  newTask(uid, {
    critterId: "bramble",
    title: "Find out what the council tax is",
    queuedBy: "pip",
    partOf: "job",
    instructions: "The band is on last year's bill. Say the amount and when it's due.",
    ...more,
  });

const session = { id: "session-1", agent: "claude-acp" };

/** The owner runs Pip, who manages Bramble, and has a job under way. */
describe("parts of a manager's job", () => {
  const environment = useRulesTestEnvironment();
  const as = (uid: string, id: string) =>
    doc(signedInAs(environment(), uid).firestore(), taskPath(id));

  beforeEach(async () => {
    await seedCrib(environment());
    await seed(environment(), {
      [cribChildPath(cribId, "critters", "pip")]: newCritter(),
      [cribChildPath(cribId, "critters", "bramble")]: newCritter(),
      [cribChildPath(cribId, "critters", "moss")]: newCritter(),
      [cribChildPath(cribId, "runners", "owners")]: runningRunner(ownerUid, 0),
      [cribChildPath(cribId, "leases", "pip")]: {
        ...newLease("owners", ownerUid),
        acquiredAt: yesterday,
      },
      [hirePath]: hire(),
      [taskPath("job")]: storedTask("active", { title: "Sort the bills out" }),
      [taskPath("over")]: storedTask("done", { title: "Sort last year's bills out" }),
      [taskPath("moss-job")]: storedTask("active", { critterId: "moss" }),
    });
  });

  it("are shared out by whoever runs the manager, to a critter that works for it", async () => {
    await assertSucceeds(setDoc(as(ownerUid, "a"), part(ownerUid)));
    await assertFails(setDoc(as(playerUid, "b"), part(playerUid)));
    await assertFails(setDoc(as(ownerUid, "c"), part(ownerUid, { critterId: "moss" })));
  });

  it("wait until both critters have agreed to the job", async () => {
    await seed(environment(), { [hirePath]: hire({ hiredAnswer: null }) });
    await assertFails(setDoc(as(ownerUid, "a"), part(ownerUid)));
    await seed(environment(), {
      [hirePath]: hire({ hiredAnswer: { agrees: false, why: "I've enough on." } }),
    });
    await assertFails(setDoc(as(ownerUid, "a"), part(ownerUid)));
  });

  it("belong to a job of the manager's own that isn't over", async () => {
    await assertFails(setDoc(as(ownerUid, "a"), part(ownerUid, { partOf: "nothing" })));
    await assertFails(setDoc(as(ownerUid, "b"), part(ownerUid, { partOf: "over" })));
    await assertFails(setDoc(as(ownerUid, "c"), part(ownerUid, { partOf: "moss-job" })));
    await assertFails(setDoc(as(ownerUid, "d"), part(ownerUid, { queuedBy: null })));
  });

  it("keep their job and their instructions, which are only so long", async () => {
    await assertFails(
      setDoc(
        as(ownerUid, "a"),
        part(ownerUid, { instructions: "x".repeat(delegationSettings.instructionsLength + 1) }),
      ),
    );
    await assertSucceeds(setDoc(as(ownerUid, "a"), part(ownerUid)));
    await assertFails(updateDoc(as(ownerUid, "a"), { partOf: null, updatedAt: serverTimestamp() }));
    await assertFails(
      updateDoc(as(ownerUid, "a"), {
        instructions: "Pay it too.",
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it("stay part of the same job when anyone in the crib sends one back", async () => {
    await seed(environment(), {
      [taskPath("done")]: storedTask("done", {
        critterId: "bramble",
        queuedBy: "pip",
        partOf: "job",
        report: "It's £1,840.",
      }),
    });
    const db = signedInAs(environment(), playerUid).firestore();
    const sendBack = (id: string, more: DocumentData = {}) =>
      writeBatch(db)
        .update(doc(db, taskPath("done")), {
          review: { verdict: "returned", by: playerUid, at: serverTimestamp() },
          updatedAt: serverTimestamp(),
        })
        .set(doc(db, taskPath(id)), part(playerUid, { followUpOf: "done", ...more }))
        .commit();

    await assertFails(sendBack("again", { partOf: "moss-job", queuedBy: "moss" }));
    await assertSucceeds(sendBack("again"));
  });

  it("leave their manager's task waiting, to be told something, stopped or gone back to", async () => {
    await assertSucceeds(updateDoc(as(ownerUid, "job"), { session, updatedAt: serverTimestamp() }));
    await assertSucceeds(
      updateDoc(as(ownerUid, "job"), { state: "queued", updatedAt: serverTimestamp() }),
    );
    await assertSucceeds(
      updateDoc(as(playerUid, "job"), {
        message: {
          id: crypto.randomUUID(),
          text: "Leave the gas one, it's paid",
          by: playerUid,
          at: serverTimestamp(),
        },
        updatedAt: serverTimestamp(),
      }),
    );
    await assertSucceeds(
      updateDoc(as(playerUid, "job"), {
        stop: { by: playerUid, at: serverTimestamp() },
        updatedAt: serverTimestamp(),
      }),
    );
    await assertSucceeds(
      updateDoc(as(ownerUid, "job"), {
        state: "failed",
        report: "Stopped before it finished.",
        updatedAt: serverTimestamp(),
      }),
    );
  });
});
