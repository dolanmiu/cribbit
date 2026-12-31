import { afterEach, describe, expect, it, vi } from "vitest";

import { acornSettings } from "@punktown/models";

import { db, firestore, resetFirestore } from "./fakeFirestore.test-utils";
import { createTaskWrites } from "./taskWrites";

vi.mock(
  "firebase/firestore",
  async () => (await import("./fakeFirestore.test-utils")).firestore.module,
);

afterEach(resetFirestore);

describe("createTaskWrites", () => {
  it("queues a task for a critter, then moves it along", async () => {
    const tasks = createTaskWrites(db);

    await tasks.queue("crib-1", {
      id: "t1",
      critterId: "fern",
      title: "Fix the flaky test",
      order: 3,
      createdBy: "pip-uid",
    });

    expect(firestore.docs.get("cribs/crib-1/tasks/t1")).toMatchObject({
      critterId: "fern",
      title: "Fix the flaky test",
      state: "queued",
      order: 3,
      createdBy: "pip-uid",
      createdAt: { seconds: 5 },
    });

    await tasks.setState("crib-1", "t1", "active");
    await tasks.end("crib-1", "t1", { state: "done", report: "Fixed it.", uid: "pip-uid" });

    expect(firestore.docs.get("cribs/crib-1/tasks/t1")).toMatchObject({
      state: "done",
      title: "Fix the flaky test",
      report: "Fixed it.",
      review: null,
      followUpOf: null,
    });
  });

  it("fills in what a task stored before reviews lacks as it moves it along", async () => {
    const tasks = createTaskWrites(db);
    const older = {
      critterId: "fern",
      title: "Fix the flaky test",
      state: "queued",
      order: 0,
      createdBy: "pip-uid",
    };

    firestore.docs.set("cribs/crib-1/tasks/old", older);
    firestore.docs.set("cribs/crib-1/tasks/older", older);
    await tasks.setState("crib-1", "old", "active");
    await tasks.end("crib-1", "older", { state: "failed", report: "Stopped.", uid: "pip-uid" });

    expect(firestore.docs.get("cribs/crib-1/tasks/old")).toMatchObject({
      state: "active",
      report: null,
      review: null,
      followUpOf: null,
    });
    expect(firestore.docs.get("cribs/crib-1/tasks/older")).toMatchObject({
      state: "failed",
      report: "Stopped.",
      review: null,
    });
  });

  it("earns the crib its acorns as each task is done, and once only", async () => {
    const tasks = createTaskWrites(db);
    const purse = "cribs/crib-1/purses/main";
    const { starting, perTask } = acornSettings;
    const queue = (id: string) =>
      tasks.queue("crib-1", { id, critterId: "fern", title: id, order: 0, createdBy: "pip-uid" });

    const done = (id: string) =>
      tasks.end("crib-1", id, { state: "done", report: "Done.", uid: "fern-uid" });

    await queue("t1");
    await queue("t2");
    await queue("t3");
    await done("t1");

    expect(firestore.docs.get(purse)).toMatchObject({
      acorns: starting + perTask,
      change: { kind: "earned", id: "t1" },
      changedBy: "fern-uid",
      changedAt: { seconds: 5 },
    });

    await done("t1");
    await done("t2");
    await tasks.end("crib-1", "t3", { state: "failed", report: "Stopped.", uid: "fern-uid" });

    expect(firestore.docs.get(purse)).toMatchObject({
      acorns: starting + 2 * perTask,
      change: { kind: "earned", id: "t2" },
    });
  });

  it("counts each task done, and each piece of work looked over, towards the crib's treasures", async () => {
    const tasks = createTaskWrites(db);
    const tallies = "cribs/crib-1/tallies/main";
    const queue = (id: string) =>
      tasks.queue("crib-1", { id, critterId: "fern", title: id, order: 0, createdBy: "pip-uid" });

    await queue("t1");
    await queue("t2");
    await queue("t3");
    await tasks.end("crib-1", "t3", { state: "failed", report: "Stopped.", uid: "fern-uid" });

    expect(firestore.docs.get(tallies)).toBeUndefined();

    await tasks.end("crib-1", "t1", { state: "done", report: "Done.", uid: "fern-uid" });

    expect(firestore.docs.get(tallies)).toMatchObject({
      done: 1,
      lookedOver: 0,
      change: { kind: "done", id: "t1" },
      changedBy: "fern-uid",
      changedAt: { seconds: 5 },
    });

    await tasks.end("crib-1", "t2", { state: "done", report: "Done.", uid: "fern-uid" });
    await tasks.review("crib-1", "t1", { verdict: "accepted", uid: "sam-uid", followUp: null });
    await tasks.review("crib-1", "t1", { verdict: "accepted", uid: "sam-uid", followUp: null });
    await tasks.review("crib-1", "t3", { verdict: "accepted", uid: "sam-uid", followUp: null });

    expect(firestore.docs.get(tallies)).toMatchObject({
      done: 2,
      lookedOver: 2,
      change: { kind: "lookedOver", id: "t3" },
      changedBy: "sam-uid",
    });
  });

  it("fills in what finished work stored before agents could queue tasks lacks as it looks it over", async () => {
    const tasks = createTaskWrites(db);

    firestore.docs.set("cribs/crib-1/tasks/t1", {
      critterId: "fern",
      title: "Fix the flaky test",
      state: "done",
      order: 0,
      createdBy: "pip-uid",
      report: "Fixed it.",
      review: null,
      followUpOf: null,
    });

    expect(
      await tasks.review("crib-1", "t1", { verdict: "accepted", uid: "sam-uid", followUp: null }),
    ).toBe(true);
    expect(firestore.docs.get("cribs/crib-1/tasks/t1")).toMatchObject({
      queuedBy: null,
      review: { verdict: "accepted", by: "sam-uid" },
    });
  });

  it("looks finished work over once, sending it back with a follow-up for the same critter", async () => {
    const tasks = createTaskWrites(db);
    const queue = (id: string) =>
      tasks.queue("crib-1", {
        id,
        critterId: "fern",
        title: id,
        order: 0,
        createdBy: "pip-uid",
        agent: "codex",
        scout: true,
      });
    const followUp = { id: "t2", title: "Cover the Windows path too", order: -1 };

    await queue("t1");
    await queue("waiting");

    expect(
      await tasks.review("crib-1", "t1", { verdict: "accepted", uid: "sam-uid", followUp: null }),
    ).toBe(false);

    await tasks.end("crib-1", "t1", { state: "done", report: "Fixed it.", uid: "pip-uid" });

    expect(
      await tasks.review("crib-1", "t1", { verdict: "returned", uid: "sam-uid", followUp }),
    ).toBe(true);
    expect(
      await tasks.review("crib-1", "t1", { verdict: "accepted", uid: "pip-uid", followUp: null }),
    ).toBe(false);

    expect(firestore.docs.get("cribs/crib-1/tasks/t1")).toMatchObject({
      review: { verdict: "returned", by: "sam-uid", at: { seconds: 5 } },
    });
    expect(firestore.docs.get("cribs/crib-1/tasks/t2")).toMatchObject({
      critterId: "fern",
      title: "Cover the Windows path too",
      state: "queued",
      order: -1,
      createdBy: "sam-uid",
      review: null,
      followUpOf: "t1",
      agent: "codex",
      scout: true,
    });
  });

  it("asks to take an agent's finished work back until its runner answers, which it does once", async () => {
    const tasks = createTaskWrites(db);
    const undoOf = () =>
      (firestore.docs.get("cribs/crib-1/tasks/t1") as { undo: unknown } | undefined)?.undo;

    await tasks.queue("crib-1", {
      id: "t1",
      critterId: "fern",
      title: "t1",
      order: 0,
      createdBy: "u",
    });
    await tasks.askToUndo("crib-1", "t1", "pip-uid");

    expect(undoOf()).toBeNull();

    await tasks.setState("crib-1", "t1", "active");
    await tasks.end("crib-1", "t1", { state: "done", report: "Fixed it.", uid: "fern-uid" });
    await tasks.askToUndo("crib-1", "t1", "pip-uid");
    await tasks.askToUndo("crib-1", "t1", "sam-uid");

    expect(undoOf()).toMatchObject({ by: "pip-uid", said: null });

    await tasks.answerUndo("crib-1", "t1", "Put clock.ts back as it was before it.");
    await tasks.answerUndo("crib-1", "t1", "Again.");

    expect(undoOf()).toMatchObject({
      by: "pip-uid",
      said: "Put clock.ts back as it was before it.",
    });

    await tasks.askToUndo("crib-1", "t1", "sam-uid");

    expect(undoOf()).toMatchObject({ by: "sam-uid", said: null });
  });

  it("keeps the conversation the agent of work under way has open", async () => {
    const tasks = createTaskWrites(db);
    const session = { id: "session-1", agent: "claude-acp" };

    await tasks.queue("crib-1", {
      id: "t1",
      critterId: "fern",
      title: "t1",
      order: 0,
      createdBy: "u",
    });
    await tasks.keepSession("crib-1", "t1", session);

    expect(firestore.docs.get("cribs/crib-1/tasks/t1")).toMatchObject({ session: null });

    await tasks.setState("crib-1", "t1", "active");
    await tasks.keepSession("crib-1", "t1", session);

    expect(firestore.docs.get("cribs/crib-1/tasks/t1")).toMatchObject({ session });

    // An agent that couldn't pick that one up opens another.
    await tasks.keepSession("crib-1", "t1", { ...session, id: "session-2" });

    expect(firestore.docs.get("cribs/crib-1/tasks/t1")).toMatchObject({
      session: { id: "session-2" },
    });
  });

  it("takes back a task that still waits, but not one under way", async () => {
    const tasks = createTaskWrites(db);
    const queue = (id: string) =>
      tasks.queue("crib-1", { id, critterId: "fern", title: id, order: 0, createdBy: "pip-uid" });

    await queue("waiting");
    await queue("started");
    await tasks.setState("crib-1", "started", "active");

    await tasks.withdraw("crib-1", "waiting");
    await tasks.withdraw("crib-1", "started");
    await tasks.withdraw("crib-1", "gone");

    expect(firestore.docs.has("cribs/crib-1/tasks/waiting")).toBe(false);
    expect(firestore.docs.get("cribs/crib-1/tasks/started")).toMatchObject({ state: "active" });
  });
});
