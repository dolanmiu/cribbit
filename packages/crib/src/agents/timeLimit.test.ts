// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { TaskState } from "@punktown/models";

import { stoppedReport } from "../runner/reviews";
import { cribWith, startRunner, stopStarted } from "./taskRunner.test-utils";

/** What a task cost where its agent said nothing of tokens or money: only its time. */
const noCostSaid = expect.objectContaining({ tokens: null, cost: null });

const fixing = { id: "t1", title: "Fix the flaky test", order: 1 } as const;

/** The crib with its one task, which may run `limit` minutes. */
const limited = (limit: number | null, state: TaskState = "queued") => ({
  ...cribWith([{ ...fixing, state }]),
  taskLimitMinutes: limit,
});

const minutes = (count: number) => vi.advanceTimersByTimeAsync(count * 60_000);

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(async () => {
  await stopStarted();
  vi.useRealTimers();
});

describe("the crib's time limit for a task", () => {
  it("stops work that runs out of time, saying why, for whoever looks it over", async () => {
    const { taskRunner, runs, latest, end } = startRunner();

    taskRunner.look(limited(30));
    await minutes(29);

    expect(runs[0].task.signal.aborted).toBe(false);

    await minutes(1);

    expect(runs[0].task.signal.aborted).toBe(true);
    await vi.waitFor(() => expect(end).toHaveBeenCalled());
    expect(end).toHaveBeenCalledWith("crib-1", "t1", {
      state: "failed",
      report:
        "Stopped after 30 minutes, the longest this crib lets a task run, so its changes may be half made.",
      uid: "sam-uid",
      spent: noCostSaid,
    });
    expect(latest()?.activity.slice(-2)).toEqual([
      "Out of time after 30 minutes: Fix the flaky test",
      "It took 30 min.",
    ]);
  });

  it("doesn't count the time the agent waits on someone's answer", async () => {
    const { taskRunner, runs } = startRunner();

    taskRunner.look(limited(30));
    await minutes(10);
    const asked = runs[0].task.ask({
      action: "Edit src/clock.ts",
      detail: null,
      canOnce: true,
      canAlways: false,
    });
    await minutes(60);

    expect(runs[0].task.signal.aborted).toBe(false);

    taskRunner.answer("once");
    await asked;
    await minutes(19);

    expect(runs[0].task.signal.aborted).toBe(false);

    await minutes(1);

    expect(runs[0].task.signal.aborted).toBe(true);
  });

  it("follows the limit as the owner changes it, counted from when the work started", async () => {
    const { taskRunner, runs, end } = startRunner();

    taskRunner.look(limited(null));
    await minutes(90);
    taskRunner.look(limited(240, "active"));
    await minutes(60);

    expect(runs[0].task.signal.aborted).toBe(false);

    // Two and a half hours in, the owner allows a task two.
    taskRunner.look(limited(120, "active"));
    await minutes(0);

    expect(runs[0].task.signal.aborted).toBe(true);
    await vi.waitFor(() => expect(end).toHaveBeenCalled());
    expect(end.mock.calls[0][2].report).toBe(
      stoppedReport(undefined, { by: "limit", minutes: 120 }),
    );
    expect(end.mock.calls[0][2].report).toMatch(/^Stopped after 2 hours/);
  });

  it("lets work that finished in time stand", async () => {
    const { taskRunner, runs, end } = startRunner();

    taskRunner.look(limited(60));
    await minutes(10);
    runs[0].finish({ ok: true, summary: "Fixed it.", said: "Fixed it." });
    await minutes(120);

    expect(end).toHaveBeenCalledOnce();
    expect(end).toHaveBeenCalledWith("crib-1", "t1", {
      state: "done",
      report: "Fixed it.",
      uid: "sam-uid",
      spent: noCostSaid,
    });
  });
});
