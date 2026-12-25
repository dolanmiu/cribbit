import { afterEach, describe, expect, it, vi } from "vitest";

import { db, firestore, resetFirestore } from "./fakeFirestore.test-utils";
import { createTaskWrites } from "./taskWrites";

vi.mock(
  "firebase/firestore",
  async () => (await import("./fakeFirestore.test-utils")).firestore.module,
);

afterEach(resetFirestore);

const path = "cribs/crib-1/tasks/t1";

/** A task in `state`, stored before work could be steered, so it lacks the fields that added. */
const storeTask = (state: string) =>
  firestore.docs.set(path, {
    critterId: "fern",
    title: "Fix the flaky test",
    state,
    order: 0,
    createdBy: "pip-uid",
    report: null,
    review: null,
    followUpOf: null,
    queuedBy: null,
  });

describe("steering work under way", () => {
  it("leaves one message at a time for the agent, cleared once its runner hands it over", async () => {
    const tasks = createTaskWrites(db);

    storeTask("active");

    expect(await tasks.tell("crib-1", "t1", { text: "Use the fake clock", uid: "sam-uid" })).toBe(
      true,
    );
    expect(await tasks.tell("crib-1", "t1", { text: "And the tests", uid: "sam-uid" })).toBe(false);

    const left = firestore.docs.get(path) as { message: { id: string } };

    expect(left).toMatchObject({
      message: { text: "Use the fake clock", by: "sam-uid", at: { seconds: 5 } },
      stop: null,
      after: [],
      spent: null,
      agent: null,
      scout: false,
      pullRequest: false,
      undo: null,
      session: null,
    });

    await tasks.heard("crib-1", "t1", "another");
    expect(firestore.docs.get(path)).toMatchObject({ message: { text: "Use the fake clock" } });

    await tasks.heard("crib-1", "t1", left.message.id);
    expect(firestore.docs.get(path)).toMatchObject({ message: null });
    expect(await tasks.tell("crib-1", "t1", { text: "And the tests", uid: "sam-uid" })).toBe(true);
  });

  it("tells nothing to work that isn't under way", async () => {
    const tasks = createTaskWrites(db);

    storeTask("queued");

    expect(await tasks.tell("crib-1", "t1", { text: "Hello", uid: "sam-uid" })).toBe(false);
    expect(await tasks.tell("crib-1", "gone", { text: "Hello", uid: "sam-uid" })).toBe(false);
    expect(firestore.docs.get(path)).not.toHaveProperty("message");
  });

  it("asks work under way to stop once, as whoever asked first", async () => {
    const tasks = createTaskWrites(db);

    storeTask("blocked");
    await tasks.askToStop("crib-1", "t1", "sam-uid");
    await tasks.askToStop("crib-1", "t1", "pip-uid");

    expect(firestore.docs.get(path)).toMatchObject({
      state: "blocked",
      stop: { by: "sam-uid", at: { seconds: 5 } },
      message: null,
    });

    storeTask("done");
    await tasks.askToStop("crib-1", "t1", "sam-uid");

    expect(firestore.docs.get(path)).not.toHaveProperty("stop");
  });
});

describe("steering a job that waits for its parts", () => {
  const session = { id: "session-1", agent: "claude-acp" };

  /** A job its agent has started, shared out, and put back in the queue. */
  const waitingJob = async () => {
    const tasks = createTaskWrites(db);

    storeTask("active");
    await tasks.keepSession("crib-1", "t1", session);
    await tasks.setState("crib-1", "t1", "queued");

    return tasks;
  };

  it("can be told something, or stopped, like work under way", async () => {
    const tasks = await waitingJob();

    expect(await tasks.tell("crib-1", "t1", { text: "Leave the gas", uid: "sam-uid" })).toBe(true);
    await tasks.askToStop("crib-1", "t1", "sam-uid");

    expect(firestore.docs.get(path)).toMatchObject({
      state: "queued",
      message: { text: "Leave the gas" },
      stop: { by: "sam-uid" },
    });
  });

  it("can't be taken back as if nobody had started on it", async () => {
    const tasks = await waitingJob();

    await tasks.withdraw("crib-1", "t1");

    expect(firestore.docs.has(path)).toBe(true);
  });
});
