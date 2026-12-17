// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { cribWith, runner, startRunner, stopStarted } from "./taskRunner.test-utils";

const fixing = { id: "t1", title: "Fix the flaky test", order: 1, state: "queued" } as const;

const minutes = (count: number) => vi.advanceTimersByTimeAsync(count * 60_000);

beforeEach(() => {
  vi.useFakeTimers({ now: 1_000_000 });
});

afterEach(async () => {
  await stopStarted();
  vi.useRealTimers();
});

describe("noticing an agent gone quiet", () => {
  it("tells the household when the agent says nothing for ten minutes, and when it speaks", async () => {
    const { taskRunner, runs, latest, setQuiet } = startRunner();

    taskRunner.look(cribWith([fixing]));
    await minutes(5);
    runs[0].task.heard?.();
    await minutes(9);

    expect(setQuiet).not.toHaveBeenCalled();

    await minutes(1);

    expect(setQuiet).toHaveBeenCalledWith("crib-1", runner, "burrow", 1_000_000 + 5 * 60_000);
    expect(latest()?.activity.at(-1)).toBe(
      "No word from the agent for 10 minutes: it may be stuck.",
    );
    expect(runs[0].task.signal.aborted).toBe(false);

    runs[0].task.heard?.();
    runs[0].task.heard?.();
    await minutes(0);

    expect(setQuiet.mock.calls.map(([, , , sinceMs]) => sinceMs)).toEqual([
      1_000_000 + 5 * 60_000,
      null,
    ]);
    expect(latest()?.activity.at(-1)).toBe("Heard from the agent again.");

    await minutes(10);

    expect(setQuiet).toHaveBeenCalledTimes(3);
  });

  it("doesn't call an agent waiting on someone's answer quiet", async () => {
    const { taskRunner, runs, setQuiet } = startRunner();

    taskRunner.look(cribWith([fixing]));
    await minutes(2);
    const asked = runs[0].task.ask({
      action: "Edit src/clock.ts",
      detail: null,
      canOnce: true,
      canAlways: false,
    });
    await minutes(60);

    expect(setQuiet).not.toHaveBeenCalled();

    taskRunner.answer("once");
    await asked;
    await minutes(9);

    expect(setQuiet).not.toHaveBeenCalled();

    await minutes(1);

    expect(setQuiet).toHaveBeenCalledOnce();
  });

  it("stops watching once the agent's work is over", async () => {
    const { taskRunner, runs, setQuiet } = startRunner();

    taskRunner.look(cribWith([fixing]));
    await minutes(5);
    runs[0].finish({ ok: true, summary: "Fixed it.", said: "Fixed it." });
    await minutes(60);

    expect(setQuiet).not.toHaveBeenCalled();
  });
});
