// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import { cribWith, startRunner, stopStarted } from "./taskRunner.test-utils";

/** What a task cost where its agent said nothing of tokens or money: only its time. */
const noCostSaid = expect.objectContaining({ tokens: null, cost: null });

afterEach(async () => {
  vi.useRealTimers();
  await stopStarted();
});

describe("createTaskRunner's reports", () => {
  it("keeps everything the agent said as it finished for whoever looks the work over", async () => {
    const { taskRunner, runs, end } = startRunner();
    const said = "Gave the clock test a fixed clock.\n\nThe whole suite passes now.";

    taskRunner.look(
      cribWith([{ id: "t", title: "Fix the flaky test", state: "queued", order: 0 }]),
    );
    runs[0].finish({ ok: true, summary: said.slice(-20), said });

    await vi.waitFor(() =>
      expect(end).toHaveBeenCalledWith("crib-1", "t", {
        state: "done",
        report: said,
        uid: "sam-uid",
        spent: noCostSaid,
      }),
    );
  });

  it("keeps what the work cost: how long it took, and what its agent said it used", async () => {
    vi.useFakeTimers();

    const { taskRunner, runs, end, latest } = startRunner();
    const spent = { tokens: 48_400, cost: { amount: 0.84, currency: "USD" } };

    taskRunner.look(
      cribWith([{ id: "t", title: "Fix the flaky test", state: "queued", order: 0 }]),
    );
    await vi.advanceTimersByTimeAsync(12 * 60_000);
    runs[0].finish({ ok: true, summary: "Fixed it.", said: "Fixed it.", spent });
    await vi.waitFor(() => expect(end).toHaveBeenCalled());

    expect(end).toHaveBeenCalledWith("crib-1", "t", {
      state: "done",
      report: "Fixed it.",
      uid: "sam-uid",
      spent: { seconds: 720, ...spent },
    });
    expect(latest()?.activity.at(-1)).toBe("It took 12 min, 48k tokens, and $0.84.");
  });

  it("keeps the agent of a question from changing anything, and has it file what it found", () => {
    const { taskRunner, runs } = startRunner();

    taskRunner.look(
      cribWith([
        { id: "q", title: "Why is the build slow?", state: "queued", order: 0, scout: true },
        { id: "t", title: "Speed the build up", state: "queued", order: 1 },
      ]),
    );

    expect(runs[0].task.onlyLooks).toBe(true);
    expect(runs[0].task.prompt).toMatch(/^This is a question to look into, not a change\./);
    expect(runs[0].task.prompt).toContain("File what you found as a note with write_note");
    expect(runs[0].task.prompt.endsWith("\n\nWhy is the build slow?")).toBe(true);
  });

  it("tells the agent of work sent back what the earlier task did and what's left", () => {
    const { taskRunner, runs } = startRunner();

    taskRunner.look(
      cribWith([
        {
          id: "earlier",
          title: "Fix the flaky test",
          state: "done",
          order: 0,
          report: "Gave the clock test a fixed clock.",
          review: { verdict: "returned", by: "sam-uid", atMs: 0 },
        },
        {
          id: "again",
          title: "Cover the Windows path too",
          state: "queued",
          order: 1,
          followUpOf: "earlier",
        },
      ]),
    );

    const [{ task }] = runs;

    expect(task.prompt).toContain("The earlier task was: Fix the flaky test");
    expect(task.prompt).toContain("Gave the clock test a fixed clock.");
    expect(task.prompt).toContain("What's left to do: Cover the Windows path too");
  });
});
