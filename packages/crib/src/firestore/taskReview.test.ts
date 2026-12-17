import { afterEach, describe, expect, it, vi } from "vitest";

import { db, firestore, resetFirestore } from "./fakeFirestore.test-utils";
import { createTaskWrites } from "./taskWrites";

vi.mock(
  "firebase/firestore",
  async () => (await import("./fakeFirestore.test-utils")).firestore.module,
);

afterEach(resetFirestore);

const mergeOf = (id: string) =>
  (firestore.docs.get(`cribs/crib-1/tasks/${id}`) as { merge: unknown } | undefined)?.merge;

/** A crib that merges accepted work or not, with finished work in it, `pr` delivered as a pull request. */
const finishedWork = async (mergeOnAccept: boolean | undefined) => {
  const tasks = createTaskWrites(db);

  firestore.docs.set("cribs/crib-1", mergeOnAccept === undefined ? {} : { mergeOnAccept });

  for (const [id, pullRequest] of [
    ["pr", true],
    ["here", false],
  ] as const) {
    await tasks.queue("crib-1", {
      id,
      critterId: "fern",
      title: id,
      order: 0,
      createdBy: "u",
      pullRequest,
    });
    await tasks.end("crib-1", id, { state: "done", report: "Fixed it.", uid: "fern-uid" });
  }

  return tasks;
};

describe("reviewing work in a crib that merges accepted work", () => {
  it("asks for an accepted pull request to be merged, which its runner answers once", async () => {
    const tasks = await finishedWork(true);

    await tasks.review("crib-1", "pr", { verdict: "accepted", uid: "sam-uid", followUp: null });
    await tasks.review("crib-1", "here", { verdict: "accepted", uid: "sam-uid", followUp: null });

    expect(mergeOf("pr")).toMatchObject({ by: "sam-uid", said: null });
    expect(mergeOf("here")).toBeNull();

    await tasks.answerMerge("crib-1", "pr", "Merged #12 into main.");
    await tasks.answerMerge("crib-1", "pr", "Again.");

    expect(mergeOf("pr")).toMatchObject({ by: "sam-uid", said: "Merged #12 into main." });
  });

  it("asks nothing when work is sent back, let go, or the crib doesn't merge", async () => {
    const tasks = await finishedWork(true);
    const followUp = { id: "pr-again", title: "Cover the Windows path too", order: -1 };

    await tasks.review("crib-1", "pr", { verdict: "returned", uid: "sam-uid", followUp });

    expect(mergeOf("pr")).toBeNull();
    expect(mergeOf("pr-again")).toBeNull();

    await tasks.queue("crib-1", {
      id: "stopped",
      critterId: "fern",
      title: "stopped",
      order: 0,
      createdBy: "u",
      pullRequest: true,
    });
    await tasks.end("crib-1", "stopped", { state: "failed", report: "Ran out.", uid: "fern-uid" });
    await tasks.review("crib-1", "stopped", {
      verdict: "accepted",
      uid: "sam-uid",
      followUp: null,
    });

    expect(mergeOf("stopped")).toBeNull();

    for (const setting of [false, undefined]) {
      resetFirestore();
      const unmerged = await finishedWork(setting);

      await unmerged.review("crib-1", "pr", {
        verdict: "accepted",
        uid: "sam-uid",
        followUp: null,
      });

      expect(mergeOf("pr")).toBeNull();
    }
  });
});
