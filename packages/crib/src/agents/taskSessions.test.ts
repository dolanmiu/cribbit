// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import { cribWith, startRunner, stopStarted } from "./taskRunner.test-utils";

afterEach(stopStarted);

/** The agent the runner starts in these tests, as a session keeps it. */
const claudeAcp = "claude-acp";

const spent = (amount: number) => ({
  seconds: 60,
  tokens: null,
  cost: { amount, currency: "USD" },
});

describe("the conversations a critter's tasks have", () => {
  it("keeps the conversation an agent opens, for another try to pick up", async () => {
    const { taskRunner, runs, keepSession } = startRunner();

    taskRunner.look(cribWith([{ id: "t", title: "Fix the clock", state: "queued", order: 0 }]));
    runs[0].task.onSession?.("session-1");

    expect(runs[0].task.resume).toBeUndefined();
    await vi.waitFor(() =>
      expect(keepSession).toHaveBeenCalledWith("crib-1", "t", {
        id: "session-1",
        agent: claudeAcp,
      }),
    );
  });

  it("picks the earlier try's conversation up for work sent back, counting what it cost so far", () => {
    const { taskRunner, runs } = startRunner();
    const session = { id: "session-1", agent: claudeAcp };

    taskRunner.look(
      cribWith([
        { id: "a", title: "Fix the clock", state: "failed", order: 0, session, spent: spent(1) },
        {
          id: "b",
          title: "Fix the clock",
          state: "done",
          order: 1,
          session,
          spent: spent(0.5),
          followUpOf: "a",
        },
        { id: "c", title: "Cover Windows too", state: "queued", order: 2, followUpOf: "b" },
      ]),
    );

    expect(runs[0].task.resume).toEqual({
      sessionId: "session-1",
      prompt:
        "Someone looked your work over and sent it back. What's left to do: Cover Windows too",
      spentBefore: { amount: 1.5, currency: "USD" },
    });
  });

  it("tells an agent picking up work that stopped short to look at what it left first", () => {
    const { taskRunner, runs } = startRunner();
    const session = { id: "session-1", agent: claudeAcp };

    taskRunner.look(
      cribWith([
        { id: "a", title: "Fix the clock", state: "failed", order: 0, session },
        { id: "b", title: "Fix the clock", state: "queued", order: 1, followUpOf: "a" },
      ]),
    );

    expect(runs[0].task.resume?.prompt).toBe(
      "Your work stopped before it finished, so look at what you left first, since you may " +
        "have stopped partway through a change. Then carry on: Fix the clock",
    );
    expect(runs[0].task.resume?.spentBefore).toBeNull();
  });

  it("starts afresh where another agent had the earlier conversation", () => {
    const { taskRunner, runs } = startRunner();

    taskRunner.look(
      cribWith([
        {
          id: "a",
          title: "Fix the clock",
          state: "done",
          order: 0,
          session: { id: "session-1", agent: "codex-acp" },
        },
        { id: "b", title: "Cover Windows too", state: "queued", order: 1, followUpOf: "a" },
      ]),
    );

    expect(runs[0].task.resume).toBeUndefined();
  });
});
