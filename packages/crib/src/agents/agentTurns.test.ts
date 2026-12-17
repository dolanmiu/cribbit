// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import type { AgentTurns } from "./agentTurns";
import { cribWith, startRunner, stopStarted } from "./taskRunner.test-utils";

afterEach(stopStarted);

const fixing = { id: "t1", title: "Fix the flaky test", order: 1, state: "queued" } as const;

/** Turns that are never free until the test grants one, as a busy computer's. */
const busyComputer = () => {
  const asks: { signal: AbortSignal; grant: () => void }[] = [];
  const given = vi.fn();
  const turns: AgentTurns = {
    take: (signal, waiting) =>
      new Promise((resolve, reject) => {
        waiting(2);
        asks.push({ signal, grant: () => resolve(given) });
        signal.addEventListener("abort", () => reject(new Error("Stopped waiting.")));
      }),
  };

  return { turns, asks, given };
};

describe("taking turns with this computer's other agents", () => {
  it("waits for a turn before starting the agent, and gives it back as the task ends", async () => {
    const { turns, asks, given } = busyComputer();
    const { taskRunner, runs, states, latest } = startRunner(
      undefined,
      undefined,
      undefined,
      turns,
    );

    taskRunner.look(cribWith([fixing]));
    taskRunner.look(cribWith([fixing]));
    await vi.waitFor(() => expect(asks).toHaveLength(1));

    expect(runs).toHaveLength(0);
    expect(states()).toEqual([]);
    expect(latest()?.activity.at(-1)).toBe(
      "Waiting its turn: this computer runs 2 agents at once at most.",
    );

    asks[0].grant();
    await vi.waitFor(() => expect(runs).toHaveLength(1));

    expect(runs[0].task.prompt).toMatch(/^Fix the flaky test\n\n/);
    expect(given).not.toHaveBeenCalled();

    runs[0].finish({ ok: true, summary: "Fixed it.", said: "Fixed it." });
    await vi.waitFor(() => expect(given).toHaveBeenCalledOnce());
  });

  it("stops waiting once the task is taken back, or the runner stops", async () => {
    const { turns, asks } = busyComputer();
    const { taskRunner, runs } = startRunner(undefined, undefined, undefined, turns);

    taskRunner.look(cribWith([fixing]));
    await vi.waitFor(() => expect(asks).toHaveLength(1));
    taskRunner.look(cribWith([]));

    expect(asks[0].signal.aborted).toBe(true);

    taskRunner.look(cribWith([fixing]));
    await vi.waitFor(() => expect(asks).toHaveLength(2));
    await taskRunner.stop();

    expect(asks[1].signal.aborted).toBe(true);
    expect(runs).toHaveLength(0);
  });
});
