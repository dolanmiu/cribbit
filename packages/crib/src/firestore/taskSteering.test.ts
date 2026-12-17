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
