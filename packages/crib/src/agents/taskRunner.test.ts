// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import { limits, runnerSettings } from "@cribbit/models";

import { cutShortReport } from "../runner/reviews";
import { sampleMinute } from "../sampleCrib.test-utils";
import {
  claude,
  cribWith,
  runner,
  startRunner,
  stopStarted,
  toppedUp,
} from "./taskRunner.test-utils";

/** What a task cost where its agent said nothing of tokens or money: only its time. */
const noCostSaid = expect.objectContaining({ tokens: null, cost: null });

afterEach(stopStarted);

describe("createTaskRunner", () => {
  it("works through the critter's tasks in order, moving each and the critter along", async () => {
    const { taskRunner, runs, latest, states, statuses, end } = startRunner();

    taskRunner.look(
      cribWith([
        { id: "second", title: "Tidy the README", state: "queued", order: 2 },
        { id: "first", title: "Fix the flaky test", state: "queued", order: 1 },
      ]),
    );

    expect(runs.map(({ task }) => task.prompt)).toEqual([
      expect.stringMatching(/^Fix the flaky test\n\n/),
    ]);
    expect(runs[0].task.cwd).toBe("/work/burrow");
    expect(latest()?.task).toEqual({ id: "first", title: "Fix the flaky test" });

    runs[0].task.report("Run npm test");
    runs[0].finish({ ok: true, summary: "Fixed the race." });
    await vi.waitFor(() => expect(runs).toHaveLength(2));

    expect(states()).toEqual(["first:active", "first:done", "second:active"]);
    // Done is the write that earns the crib its acorns, as the person running the agent.
    expect(end).toHaveBeenCalledWith("crib-1", "first", {
      state: "done",
      report: "Fixed the race.",
      uid: "sam-uid",
      spent: noCostSaid,
    });
    expect(statuses()).toEqual(["working", "complete", "working"]);
    expect(latest()?.activity).toEqual([
      "Started: Fix the flaky test",
      "Run npm test",
      "Done: Fixed the race.",
      "It took under a minute.",
      "Started: Tidy the README",
    ]);
  });

  it("waits for the crib to show the last task over before taking up the next", async () => {
    const { taskRunner, runs } = startRunner();
    const tasks = [
      { id: "first", title: "Fix the flaky test", state: "queued" as const, order: 1 },
      { id: "second", title: "Tidy the README", state: "queued" as const, order: 2 },
    ];

    taskRunner.look(cribWith(tasks));
    taskRunner.look(cribWith(tasks, runner.id, { status: "working" }));
    runs[0].finish({ ok: true, summary: "Fixed the race." });
    await vi.waitFor(() => expect(runs[0].task.signal.aborted).toBe(false));
    await new Promise((resolve) => setTimeout(resolve, 10));

    expect(runs).toHaveLength(1);

    taskRunner.look(cribWith(tasks.slice(1)));

    expect(runs).toHaveLength(2);
  });

  it("holds the next task while the critter is on a break, and takes it up once it's back", () => {
    const { taskRunner, runs, latest } = startRunner();
    const tasks = [{ id: "next", title: "Tidy the README", state: "queued" as const, order: 1 }];
    const crib = cribWith(tasks);
    const snacking = { levels: { ...toppedUp, hunger: 40 }, tending: "hunger" as const };

    taskRunner.look(cribWith(tasks, runner.id, { needs: { ...snacking, minute: sampleMinute } }));

    expect(runs).toHaveLength(0);
    expect(latest()?.onBreak).toBe("hunger");

    taskRunner.look(crib);

    expect(runs).toHaveLength(1);
    expect(latest()?.onBreak).toBeNull();
  });

  it("doesn't hold work up for a break while the meadow clock is paused", () => {
    const { taskRunner, runs } = startRunner();
    const tasks = [{ id: "next", title: "Tidy the README", state: "queued" as const, order: 1 }];
    const crib = cribWith(tasks, runner.id, {
      needs: { levels: { ...toppedUp, hunger: 40 }, tending: "hunger", minute: sampleMinute },
    });

    taskRunner.look({ ...crib, clock: { ...crib.clock, speed: "pause" } });

    expect(runs).toHaveLength(1);
  });

  it("tells the meadow what the agent is doing, and starts afresh with each status", async () => {
    const { taskRunner, runs, activities } = startRunner();

    taskRunner.look(
      cribWith([{ id: "first", title: "Fix the flaky test", state: "queued", order: 1 }]),
    );
    runs[0].task.act("reading");
    runs[0].task.act("reading");
    await vi.waitFor(() => expect(activities()).toEqual(["reading"]));

    runs[0].task.act("running");
    runs[0].finish({ ok: true, summary: "Fixed." });
    await new Promise((resolve) => setTimeout(resolve, 10));

    // The step offered too soon is dropped once the task is over.
    expect(activities()).toEqual(["reading"]);
  });

  it("sends the critter to the piece its agent works at, until it steps away", async () => {
    vi.useFakeTimers();
    const { taskRunner, runs, activities, visits } = startRunner();
    const pace = runnerSettings.activityEverySeconds * 1000;

    // With no task under way, there's nothing to go and work at.
    taskRunner.visit("kanban-1");
    taskRunner.look(cribWith([{ id: "t", title: "Plan the week", state: "queued", order: 0 }]));
    runs[0].task.act("reading");
    taskRunner.visit("kanban-1");
    await vi.advanceTimersByTimeAsync(pace);
    runs[0].task.act("thinking");
    await vi.advanceTimersByTimeAsync(pace);
    runs[0].task.act("writing");
    await vi.advanceTimersByTimeAsync(pace);
    vi.useRealTimers();

    expect(activities()).toEqual(["reading", "reading", "thinking", "writing"]);
    expect(visits()).toEqual([null, "kanban-1", "kanban-1", null]);
  });

  it("asks the person when the agent wants to act, showing the critter waiting on them", async () => {
    const { taskRunner, runs, latest, states, statuses } = startRunner();

    taskRunner.look(cribWith([{ id: "t", title: "Fix it", state: "queued", order: 0 }]));
    const asked = runs[0].task.ask({
      action: "Edit src/clock.ts",
      detail: null,
      canOnce: true,
      canAlways: true,
    });

    expect(latest()?.question).toEqual({
      action: "Edit src/clock.ts",
      detail: null,
      canOnce: true,
      canAlways: true,
    });
    await vi.waitFor(() => expect(statuses().at(-1)).toBe("blocked"));
    expect(states().at(-1)).toBe("t:blocked");

    taskRunner.answer("always");

    expect(await asked).toBe("always");
    expect(latest()?.question).toBeNull();
    await vi.waitFor(() => expect(statuses().at(-1)).toBe("working"));
    expect(states().at(-1)).toBe("t:active");
  });

  it("asks the whole crib too, and takes the meadow's answer to that question only", async () => {
    const { taskRunner, runs, latest, statuses, questions } = startRunner();
    const tasks = [{ id: "t", title: "Fix it", state: "queued" as const, order: 0 }];

    taskRunner.look(cribWith(tasks));
    const asked = runs[0].task.ask({
      action: "Run npm test",
      detail: null,
      canOnce: true,
      canAlways: false,
    });
    await vi.waitFor(() => expect(questions()).toHaveLength(1));
    const { id } = questions()[0];

    expect(questions()[0]).toEqual({
      id,
      action: "Run npm test",
      detail: null,
      canOnce: true,
      canAlways: false,
      answer: null,
    });
    expect(statuses().at(-1)).toBe("blocked");

    const answered = (questionId: string) =>
      cribWith(tasks, runner.id, {
        status: "blocked",
        question: {
          id: questionId,
          action: "Run npm test",
          detail: null,
          canOnce: true,
          canAlways: false,
          answer: "no",
        },
      });

    taskRunner.look(answered("an-earlier-one"));
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(latest()?.question).not.toBeNull();

    taskRunner.look(answered(id));

    expect(await asked).toBe("no");
    expect(latest()?.question).toBeNull();
    expect(latest()?.activity.at(-1)).toBe("Not allowed in the meadow: Run npm test");
    await vi.waitFor(() => expect(statuses().at(-1)).toBe("working"));
  });

  it("keeps what the crib is asked to a line, however long the agent's step", async () => {
    const { taskRunner, runs, questions } = startRunner();

    taskRunner.look(cribWith([{ id: "t", title: "Fix it", state: "queued", order: 0 }]));
    void runs[0].task.ask({
      action: "x".repeat(1000),
      detail: "y".repeat(1000),
      canOnce: true,
      canAlways: false,
    });
    await vi.waitFor(() => expect(questions()).toHaveLength(1));

    expect(questions()[0].action).toHaveLength(limits.action);
    expect(questions()[0].detail).toHaveLength(limits.detail);
  });

  it("makes the critter's writes one after another, so its last status stands", async () => {
    const landing: (() => void)[] = [];
    const { taskRunner, runs, statuses } = startRunner(
      claude,
      () => new Promise<void>((landed) => landing.push(landed)),
    );

    taskRunner.look(cribWith([{ id: "t", title: "Fix it", state: "queued", order: 0 }]));
    runs[0].finish({ ok: true, summary: "Fixed." });
    await vi.waitFor(() => expect(landing).toHaveLength(1));

    expect(statuses()).toEqual(["working"]);

    landing[0]();
    await vi.waitFor(() => expect(statuses()).toEqual(["working", "complete"]));
    landing[1]();
  });

  it("fails a task it couldn't run, and carries on with the next", async () => {
    const { taskRunner, runs, states } = startRunner();

    taskRunner.look(
      cribWith([
        { id: "a", title: "One", state: "queued", order: 0 },
        { id: "b", title: "Two", state: "queued", order: 1 },
      ]),
    );
    runs[0].finish({ ok: false, summary: "The agent needs signing in." });
    await vi.waitFor(() => expect(runs).toHaveLength(2));

    expect(states()).toContain("a:failed");
  });

  it("marks tasks an earlier run left under way as failed, rather than running them again", async () => {
    const { taskRunner, runs, states, end } = startRunner();

    taskRunner.look(cribWith([{ id: "old", title: "Half done", state: "active", order: 0 }]));

    await vi.waitFor(() => expect(states()).toEqual(["old:failed"]));
    expect(runs).toHaveLength(0);
    // Whoever looks it over hears its changes may be half made.
    expect(end).toHaveBeenCalledWith("crib-1", "old", {
      state: "failed",
      report: cutShortReport,
      uid: "sam-uid",
      spent: null,
    });
  });

  it("stops the task under way when the critter passes to another runner", async () => {
    const { taskRunner, runs } = startRunner();
    const tasks = [{ id: "t", title: "Fix it", state: "queued" as const, order: 0 }];

    taskRunner.look(cribWith(tasks));
    taskRunner.look(cribWith(tasks, "someone-else"));

    expect(runs[0].task.signal.aborted).toBe(true);
  });

  it("leaves the tasks waiting while it doesn't hold the critter, or has no agent", () => {
    const tasks = [{ id: "t", title: "Fix it", state: "queued" as const, order: 0 }];
    const notHeld = startRunner();
    const noAgent = startRunner({ kind: "none", reason: "No agent is set up." });

    notHeld.taskRunner.look(cribWith(tasks, null));
    noAgent.taskRunner.look(cribWith(tasks));

    expect(notHeld.runs).toHaveLength(0);
    expect(noAgent.runs).toHaveLength(0);
    expect(noAgent.states()).toEqual([]);
  });

  it("says it stopped while asking, not that anyone refused, and finishes its writes", async () => {
    const { taskRunner, runs, states, latest } = startRunner();

    taskRunner.look(cribWith([{ id: "t", title: "Fix it", state: "queued", order: 0 }]));
    const asked = runs[0].task.ask({
      action: "Run rm -rf build",
      detail: null,
      canOnce: true,
      canAlways: false,
    });
    await taskRunner.stop();
    await asked;

    expect(latest()?.activity).toContain("Stopped while asking: Run rm -rf build");
    expect(latest()?.activity).not.toContain("Not allowed: Run rm -rf build");
    expect(states().at(-1)).toBe("t:failed");
  });
});
