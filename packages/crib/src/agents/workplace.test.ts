// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import { cribWith, startRunner, stopStarted } from "./taskRunner.test-utils";
import type { Workplaces } from "./workplace";

/** What a task cost where its agent said nothing of tokens or money: only its time. */
const noCostSaid = expect.objectContaining({ tokens: null, cost: null });

afterEach(stopStarted);

const fixing = { id: "t1", title: "Fix the flaky test", order: 1, state: "queued" } as const;

/** A workplace for each task, which says where it left the work. */
const worktrees = (left: string | null = "Its work is on the branch punktown/fix-t1.") => {
  const leave = vi.fn(async () => left);
  const workplace = vi.fn<Workplaces>(async ({ id }) => ({
    cwd: `/worktrees/${id}`,
    brief: "You're in a worktree of your own.",
    leave,
  }));

  return { workplace, leave };
};

describe("a task done apart from the checkout", () => {
  it("is done in its own place, told where it is, and says where the work was left", async () => {
    const { workplace, leave } = worktrees();
    const { taskRunner, runs, end, latest } = startRunner(undefined, undefined, workplace);

    taskRunner.look(cribWith([fixing]));
    await vi.waitFor(() => expect(runs).toHaveLength(1));

    expect(workplace).toHaveBeenCalledWith(expect.objectContaining({ id: "t1" }));
    expect(runs[0].task.cwd).toBe("/worktrees/t1");
    expect(runs[0].task.prompt).toMatch(
      /^You're in a worktree of your own\.\n\nFix the flaky test\n\n/,
    );

    runs[0].finish({ ok: true, summary: "Fixed it.", said: "Fixed it." });
    await vi.waitFor(() => expect(end).toHaveBeenCalled());

    expect(leave).toHaveBeenCalledOnce();
    expect(end).toHaveBeenCalledWith("crib-1", "t1", {
      state: "done",
      report: "Its work is on the branch punktown/fix-t1.\n\nFixed it.",
      uid: "sam-uid",
      spent: noCostSaid,
    });
    expect(latest()?.activity.slice(-3)).toEqual([
      "Done: Fixed it.",
      "Its work is on the branch punktown/fix-t1.",
      "It took under a minute.",
    ]);
  });

  it("takes work sent back or tried again up where its first try was done", async () => {
    const { workplace } = worktrees();
    const { taskRunner, runs } = startRunner(undefined, undefined, workplace);

    taskRunner.look(
      cribWith([
        { id: "t1", title: "Fix the flaky test", order: 1, state: "failed", report: "Cut short." },
        { id: "t2", title: "Fix the flaky test", order: 2, state: "done", followUpOf: "t1" },
        { id: "t3", title: "Cover the timer too", order: 3, state: "queued", followUpOf: "t2" },
      ]),
    );
    await vi.waitFor(() => expect(runs).toHaveLength(1));

    expect(workplace).toHaveBeenCalledOnce();
    expect(workplace).toHaveBeenCalledWith(
      expect.objectContaining({ id: "t1", title: "Fix the flaky test" }),
    );
    expect(runs[0].task.cwd).toBe("/worktrees/t1");
    expect(runs[0].task.prompt).toContain("What's left to do: Cover the timer too");
  });

  it("fails the task, saying why, when its place can't be made", async () => {
    const workplace = vi.fn<Workplaces>(async () =>
      Promise.reject(new Error("not a git checkout")),
    );
    const { taskRunner, runs, end } = startRunner(undefined, undefined, workplace);

    taskRunner.look(cribWith([fixing]));
    await vi.waitFor(() => expect(end).toHaveBeenCalled());

    expect(runs).toHaveLength(0);
    expect(end).toHaveBeenCalledWith("crib-1", "t1", {
      state: "failed",
      report: "not a git checkout",
      uid: "sam-uid",
      spent: noCostSaid,
    });
  });

  it("says when its place couldn't be tidied away", async () => {
    const { workplace, leave } = worktrees();
    const { taskRunner, runs, end } = startRunner(undefined, undefined, workplace);

    leave.mockRejectedValueOnce(new Error("worktree is locked"));
    taskRunner.look(cribWith([fixing]));
    await vi.waitFor(() => expect(runs).toHaveLength(1));
    runs[0].finish({ ok: true, summary: "Fixed it.", said: "Fixed it." });
    await vi.waitFor(() => expect(end).toHaveBeenCalled());

    expect(end.mock.calls[0][2].report).toBe(
      "Its workplace wasn't tidied away: worktree is locked\n\nFixed it.",
    );
  });

  it("tells the agent nothing extra for a place with nothing to say of itself, such as the checkout", async () => {
    const workplace = vi.fn<Workplaces>(async () => ({
      cwd: "/work/burrow",
      brief: "",
      leave: async () => "On the branch main, it made 1 commit.",
    }));
    const { taskRunner, runs } = startRunner(undefined, undefined, workplace);

    taskRunner.look(cribWith([fixing]));
    await vi.waitFor(() => expect(runs).toHaveLength(1));

    expect(runs[0].task.prompt).toMatch(/^Fix the flaky test\n\n/);
  });
});
