import { afterEach, describe, expect, it, vi } from "vitest";

import { acornSettings } from "@cribbit/models";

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
    await tasks.finish("crib-1", "t1", "pip-uid");

    expect(firestore.docs.get("cribs/crib-1/tasks/t1")).toMatchObject({
      state: "done",
      title: "Fix the flaky test",
    });
  });

  it("earns the crib its acorns as each task is done, and once only", async () => {
    const tasks = createTaskWrites(db);
    const purse = "cribs/crib-1/purses/main";
    const { starting, perTask } = acornSettings;
    const queue = (id: string) =>
      tasks.queue("crib-1", { id, critterId: "fern", title: id, order: 0, createdBy: "pip-uid" });

    await queue("t1");
    await queue("t2");
    await tasks.finish("crib-1", "t1", "fern-uid");

    expect(firestore.docs.get(purse)).toMatchObject({
      acorns: starting + perTask,
      change: { kind: "earned", id: "t1" },
      changedBy: "fern-uid",
      changedAt: { seconds: 5 },
    });

    await tasks.finish("crib-1", "t1", "fern-uid");
    await tasks.finish("crib-1", "t2", "fern-uid");

    expect(firestore.docs.get(purse)).toMatchObject({
      acorns: starting + 2 * perTask,
      change: { kind: "earned", id: "t2" },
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
