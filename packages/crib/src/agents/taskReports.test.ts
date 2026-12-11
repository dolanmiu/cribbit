// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import { cribWith, startRunner, stopStarted } from "./taskRunner.test-utils";

afterEach(stopStarted);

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
      }),
    );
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
