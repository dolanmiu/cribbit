import { afterEach, describe, expect, it, vi } from "vitest";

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

    await tasks.setState("crib-1", "t1", "done");

    expect(firestore.docs.get("cribs/crib-1/tasks/t1")).toMatchObject({
      state: "done",
      title: "Fix the flaky test",
    });
  });
});
