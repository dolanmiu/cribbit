// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import type { RunningCrib } from "../runningCrib";
import type { MergeWork } from "./merging";
import { cribWith, type GivenTask, startRunner, stopStarted } from "./taskRunner.test-utils";

afterEach(stopStarted);

/** Accepted work whose pull request someone asked to be merged. */
const accepted: GivenTask = {
  id: "t1",
  title: "Fix the flaky test",
  state: "done",
  order: 0,
  report: "Gave the clock test a fixed clock.",
  pullRequest: true,
  review: { verdict: "accepted", by: "sam-uid", atMs: 5 },
  merge: { by: "sam-uid", atMs: 5, said: null },
};

const waiting: GivenTask = { id: "t2", title: "Tidy the README", state: "queued", order: 1 };

/** The crib with `tasks`, merging accepted work unless it says otherwise. */
const merging = (
  tasks: GivenTask[],
  mergeOnAccept = true,
  holder?: string | null,
): RunningCrib => ({
  ...cribWith(tasks, holder),
  mergeOnAccept,
});

/** A runner whose merges `merge` makes. */
const startMerging = (merge?: MergeWork) =>
  startRunner(undefined, undefined, undefined, undefined, undefined, merge);

describe("merging a critter's accepted work", () => {
  it("merges its pull request once, as asked, and says what came of it", async () => {
    const merge = vi.fn<MergeWork>(async () => "Merged its pull request: https://example.com/1");
    const { taskRunner, answerMerge, latest } = startMerging(merge);

    taskRunner.look(merging([accepted]));
    taskRunner.look(merging([accepted]));
    await vi.waitFor(() => expect(answerMerge).toHaveBeenCalled());

    expect(merge).toHaveBeenCalledOnce();
    expect(merge).toHaveBeenCalledWith(expect.objectContaining({ id: "t1" }));
    expect(answerMerge).toHaveBeenCalledWith(
      "crib-1",
      "t1",
      "Merged its pull request: https://example.com/1",
    );
    expect(latest()?.activity.slice(-2)).toEqual([
      "Accepted: Fix the flaky test",
      "Merged its pull request: https://example.com/1",
    ]);
  });

  it("carries on with its work while it merges", async () => {
    const merge = vi.fn<MergeWork>(() => new Promise(() => {}));
    const { taskRunner, runs } = startMerging(merge);

    taskRunner.look(merging([accepted, waiting]));
    await vi.waitFor(() => expect(runs).toHaveLength(1));

    expect(merge).toHaveBeenCalledOnce();
    expect(runs[0]?.task.prompt).toContain("Tidy the README");
  });

  it("says why GitHub refused it, leaving the work accepted", async () => {
    const refusal = Object.assign(new Error("Command failed: gh pr merge"), {
      stderr: "X Pull request #1 is not mergeable: the merge commit cannot be cleanly created.\n",
    });
    const { taskRunner, answerMerge } = startMerging(
      vi.fn<MergeWork>(async () => Promise.reject(refusal)),
    );

    taskRunner.look(merging([accepted]));
    await vi.waitFor(() => expect(answerMerge).toHaveBeenCalled());

    expect(answerMerge).toHaveBeenCalledWith(
      "crib-1",
      "t1",
      "Its pull request wasn't merged: X Pull request #1 is not mergeable: the merge commit " +
        "cannot be cleanly created.",
    );
  });

  it("leaves it open once the crib stops merging, and says so", async () => {
    const merge = vi.fn<MergeWork>(async () => "Merged.");
    const { taskRunner, answerMerge } = startMerging(merge);

    taskRunner.look(merging([accepted], false));
    await vi.waitFor(() => expect(answerMerge).toHaveBeenCalled());

    expect(merge).not.toHaveBeenCalled();
    expect(answerMerge).toHaveBeenCalledWith(
      "crib-1",
      "t1",
      "The crib no longer merges accepted work, so its pull request is left open.",
    );
  });

  it("answers that it can't, with no way to merge, and leaves another runner's critter alone", async () => {
    const { taskRunner, answerMerge } = startMerging();

    taskRunner.look(merging([accepted], true, "someone-else"));
    taskRunner.look(merging([{ ...accepted, merge: { by: "sam-uid", atMs: 5, said: "Merged." } }]));
    await new Promise((settle) => setTimeout(settle, 10));

    expect(answerMerge).not.toHaveBeenCalled();

    taskRunner.look(merging([accepted]));
    await vi.waitFor(() => expect(answerMerge).toHaveBeenCalled());

    expect(answerMerge).toHaveBeenCalledWith(
      "crib-1",
      "t1",
      "Only a terminal or the desktop app merges a task's pull request, on the computer that " +
        "opened it.",
    );
  });
});
