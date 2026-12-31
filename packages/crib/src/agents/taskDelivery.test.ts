// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import { cribWith, startRunner, stopStarted } from "./taskRunner.test-utils";
import type { Delivered, PullRequestWords, Workplaces } from "./workplace";

afterEach(stopStarted);

const address = "https://github.com/meadow/meadow/pull/7";

const tidying = {
  id: "t1",
  title: "Tidy the README",
  order: 1,
  state: "queued",
  pullRequest: true,
} as const;

/** A worktree for each task, which delivers finished work as `delivered` says. */
const worktrees = (
  delivered: (words: PullRequestWords) => Promise<Delivered> = async () => ({
    line: `Opened a pull request for it: ${address}`,
    pullRequest: address,
  }),
) => {
  const deliver = vi.fn(delivered);
  const workplace = vi.fn<Workplaces>(async ({ id }) => ({
    cwd: `/worktrees/${id}`,
    brief: "",
    leave: async () => "Its work is on the branch punktown/tidy-t1.",
    deliver,
  }));

  return { workplace, deliver };
};

/** Runs the one task in `crib` to `outcome`, giving back the report it ended with. */
const finished = async (
  { runs, end }: ReturnType<typeof startRunner>,
  outcome: { ok: boolean; summary: string; said?: string },
) => {
  await vi.waitFor(() => expect(runs).toHaveLength(1));
  runs[0].finish(outcome);
  await vi.waitFor(() => expect(end).toHaveBeenCalled());

  return end.mock.calls[0][2].report;
};

describe("work delivered as a pull request", () => {
  it("is opened as one once it's done, and left as the task's keepsake", async () => {
    const { workplace, deliver } = worktrees();
    const runner = startRunner(undefined, undefined, workplace);

    runner.taskRunner.look(cribWith([tidying]));

    expect(
      await finished(runner, { ok: true, summary: "Tidied.", said: "Tidied the heading." }),
    ).toBe(
      "Its work is on the branch punktown/tidy-t1.\n\n" +
        `Opened a pull request for it: ${address}\n\nTidied the heading.`,
    );
    expect(workplace).toHaveBeenCalledWith(expect.objectContaining({ pullRequest: true }));
    expect(deliver).toHaveBeenCalledWith({ title: "Tidy the README", body: "Tidied the heading." });
    expect(runner.leaveKeepsake).toHaveBeenCalledWith("crib-1", "sam-uid", {
      id: expect.any(String),
      taskId: "t1",
      critterId: "burrow",
      title: "Pull request: Tidy the README",
      place: "web",
      where: address,
    });
  });

  it("opens nothing for work that failed, or that didn't ask for it", async () => {
    const failing = worktrees();
    const failed = startRunner(undefined, undefined, failing.workplace);
    const plain = worktrees();
    const asked = startRunner(undefined, undefined, plain.workplace);

    failed.taskRunner.look(cribWith([tidying]));
    asked.taskRunner.look(cribWith([{ ...tidying, pullRequest: false }]));
    await finished(failed, { ok: false, summary: "Ran out of room." });
    await finished(asked, { ok: true, summary: "Tidied." });

    expect(failing.deliver).not.toHaveBeenCalled();
    expect(plain.deliver).not.toHaveBeenCalled();
    expect(failed.leaveKeepsake).not.toHaveBeenCalled();
  });

  it("says why where none could be opened, keeping the work where it was done", async () => {
    const broken = worktrees(async () => Promise.reject(new Error("The remote hung up.")));
    const failing = startRunner(undefined, undefined, broken.workplace);
    const inCheckout = startRunner();

    failing.taskRunner.look(cribWith([tidying]));
    inCheckout.taskRunner.look(cribWith([tidying]));

    expect(await finished(failing, { ok: true, summary: "Tidied." })).toContain(
      "Couldn't open a pull request: The remote hung up.",
    );
    expect(await finished(inCheckout, { ok: true, summary: "Tidied." })).toMatch(
      /^Its work stays where it was done, which had no branch of its own to open a pull request from\./,
    );
    expect(failing.leaveKeepsake).not.toHaveBeenCalled();
    expect(inCheckout.leaveKeepsake).not.toHaveBeenCalled();
  });
});
