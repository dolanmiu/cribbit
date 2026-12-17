// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import { stoppedReport } from "../runner/reviews";
import { cribWith, startRunner, stopStarted } from "./taskRunner.test-utils";

/** What a task cost where its agent said nothing of tokens or money: only its time. */
const noCostSaid = expect.objectContaining({ tokens: null, cost: null });

afterEach(stopStarted);

const fixing = { id: "t1", title: "Fix the flaky test", order: 1 } as const;
const message = { id: "m1", text: "Use the fake clock", by: "pip-uid", atMs: 5 };

describe("steering a task under way", () => {
  it("hands a message to the agent once, however often the crib shows it, and clears it", async () => {
    const { taskRunner, runs, latest, heard } = startRunner();
    const told: string[] = [];

    taskRunner.look(cribWith([{ ...fixing, state: "queued" }]));
    runs[0].task.messages?.listen((text) => told.push(text));
    taskRunner.look(cribWith([{ ...fixing, state: "active", message }]));
    taskRunner.look(cribWith([{ ...fixing, state: "active", message: { ...message, atMs: 6 } }]));
    await vi.waitFor(() => expect(heard).toHaveBeenCalledOnce());

    expect(told).toEqual(["Use the fake clock"]);
    expect(heard).toHaveBeenCalledWith("crib-1", "t1", "m1");
    expect(latest()?.activity).toContain("Told: Use the fake clock");

    taskRunner.look(cribWith([{ ...fixing, state: "active", message: { ...message, id: "m2" } }]));

    expect(told).toEqual(["Use the fake clock", "Use the fake clock"]);
  });

  it("keeps a message for an agent still starting up", () => {
    const { taskRunner, runs } = startRunner();
    const told: string[] = [];

    taskRunner.look(cribWith([{ ...fixing, state: "queued" }]));
    taskRunner.look(cribWith([{ ...fixing, state: "active", message }]));
    runs[0].task.messages?.listen((text) => told.push(text));

    expect(told).toEqual(["Use the fake clock"]);
  });

  it("stops the agent when someone asks, ending the task with how far it got", async () => {
    const { taskRunner, runs, latest, end, statuses } = startRunner();

    taskRunner.look(cribWith([{ ...fixing, state: "queued" }]));
    taskRunner.look(cribWith([{ ...fixing, state: "active", stop: { by: "pip-uid", atMs: 5 } }]));

    expect(runs[0].task.signal.aborted).toBe(true);
    await vi.waitFor(() => expect(end).toHaveBeenCalled());

    expect(end).toHaveBeenCalledWith("crib-1", "t1", {
      state: "failed",
      report: stoppedReport(undefined),
      uid: "sam-uid",
      spent: noCostSaid,
    });
    expect(statuses().at(-1)).toBe("complete");
    expect(latest()?.activity.slice(-2)).toEqual([
      "Stopped: Fix the flaky test",
      "It took under a minute.",
    ]);
  });

  it("lets work that finished as it was stopped stand", async () => {
    const { taskRunner, runs, end } = startRunner();

    taskRunner.look(cribWith([{ ...fixing, state: "queued" }]));
    runs[0].finish({ ok: true, summary: "Fixed it.", said: "Fixed it." });
    taskRunner.look(cribWith([{ ...fixing, state: "active", stop: { by: "pip-uid", atMs: 5 } }]));
    await vi.waitFor(() => expect(end).toHaveBeenCalled());

    expect(end).toHaveBeenCalledWith("crib-1", "t1", {
      state: "done",
      report: "Fixed it.",
      uid: "sam-uid",
      spent: noCostSaid,
    });
  });
});
