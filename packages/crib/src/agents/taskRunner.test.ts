// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import { limits } from "@cribbit/models";

import type { RunnerWrites } from "../firestore/runnerWrites";
import type { TaskWrites } from "../firestore/taskWrites";
import type { RunnerIdentity } from "../runner/runnerDuties";
import type { QueuedTask, RunningCrib, StoredCritter } from "../runningCrib";
import { sampleCrib, sampleMinute } from "../sampleCrib.test-utils";
import type { AgentOutcome, AgentTask } from "./agentTask";
import type { AgentChoice } from "./knownAgents";
import { createTaskRunner, type TaskRunner, type WorkState } from "./taskRunner";

const runner: RunnerIdentity = {
  id: "terminal-1",
  uid: "sam-uid",
  displayName: "Sam",
  kind: "cli",
  home: "burrow",
  capacity: 1,
};
const claude: AgentChoice = { kind: "chosen", label: "Claude", launch: ["claude-acp"] };
const started: TaskRunner[] = [];

const toppedUp = { hunger: 80, energy: 80, fun: 80, social: 80, hygiene: 80, comfort: 80 };

/**
 * The sample crib with the checkout's critter, held by `holder`, and `tasks`
 * for it. The critter is done with any earlier task and its needs are topped
 * up, unless `critter` says otherwise.
 */
const cribWith = (
  tasks: Omit<QueuedTask, "critterId" | "updatedAtMs">[],
  holder: string | null = runner.id,
  critter: Partial<StoredCritter> = {},
): RunningCrib => {
  const crib = sampleCrib();
  const burrow: StoredCritter = {
    ...crib.critters[2],
    id: "burrow",
    home: "burrow",
    runner: holder,
    status: "complete",
    needs: { levels: toppedUp, tending: null, minute: crib.critters[2].needs.minute },
    ...critter,
  };

  return {
    ...crib,
    critters: [...crib.critters, burrow],
    tasks: tasks.map((task) => ({ ...task, critterId: "burrow", updatedAtMs: 0 })),
  };
};

/** A task runner whose agent the test drives by hand. */
const startRunner = (
  agent: AgentChoice = claude,
  writeStatus: RunnerWrites["setStatus"] = async () => {},
) => {
  const runs: { task: AgentTask; finish: (outcome: AgentOutcome) => void }[] = [];
  const work: WorkState[] = [];
  const setStatus = vi.fn<RunnerWrites["setStatus"]>(writeStatus);
  const setActivity = vi.fn<RunnerWrites["setActivity"]>(async () => {});
  const setQuestion = vi.fn<RunnerWrites["setQuestion"]>(async () => {});
  const moves: string[] = [];
  const setState = vi.fn<TaskWrites["setState"]>(async (_cribId, taskId, state) => {
    moves.push(`${taskId}:${state}`);
  });
  const finish = vi.fn<TaskWrites["finish"]>(async (_cribId, taskId) => {
    moves.push(`${taskId}:done`);
  });
  const taskRunner = createTaskRunner({
    cribId: "crib-1",
    critterId: "burrow",
    runner,
    cwd: "/work/burrow",
    agent,
    mcpServers: () => [],
    // Like a real agent, it stops when told to.
    runAgent: (_launch, task) =>
      new Promise((finish) => {
        runs.push({ task, finish });
        task.signal.addEventListener("abort", () =>
          finish({ ok: false, summary: "Stopped before it finished." }),
        );
      }),
    writes: { setStatus, setActivity, setQuestion },
    tasks: { setState, finish },
    onWork: (state) => work.push(state),
  });

  started.push(taskRunner);

  const states = () => [...moves];
  const statuses = () => setStatus.mock.calls.map(([, , change]) => change.status);

  const activities = () => setActivity.mock.calls.map(([, , , activity]) => activity);
  const questions = () => setQuestion.mock.calls.map(([, , , question]) => question);

  return {
    taskRunner,
    runs,
    latest: () => work.at(-1),
    states,
    statuses,
    activities,
    questions,
    finish,
  };
};

afterEach(async () => {
  await Promise.all(started.splice(0).map((each) => each.stop()));
});

describe("createTaskRunner", () => {
  it("works through the critter's tasks in order, moving each and the critter along", async () => {
    const { taskRunner, runs, latest, states, statuses, finish } = startRunner();

    taskRunner.look(
      cribWith([
        { id: "second", title: "Tidy the README", state: "queued", order: 2 },
        { id: "first", title: "Fix the flaky test", state: "queued", order: 1 },
      ]),
    );

    expect(runs.map(({ task }) => task.prompt)).toEqual(["Fix the flaky test"]);
    expect(runs[0].task.cwd).toBe("/work/burrow");
    expect(latest()?.task).toEqual({ id: "first", title: "Fix the flaky test" });

    runs[0].task.report("Run npm test");
    runs[0].finish({ ok: true, summary: "Fixed the race." });
    await vi.waitFor(() => expect(runs).toHaveLength(2));

    expect(states()).toEqual(["first:active", "first:done", "second:active"]);
    // Done is the write that earns the crib its acorns, as the person running the agent.
    expect(finish).toHaveBeenCalledWith("crib-1", "first", "sam-uid");
    expect(statuses()).toEqual(["working", "complete", "working"]);
    expect(latest()?.activity).toEqual([
      "Started: Fix the flaky test",
      "Run npm test",
      "Done: Fixed the race.",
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

  it("asks the person when the agent wants to act, showing the critter waiting on them", async () => {
    const { taskRunner, runs, latest, states, statuses } = startRunner();

    taskRunner.look(cribWith([{ id: "t", title: "Fix it", state: "queued", order: 0 }]));
    const asked = runs[0].task.ask({ action: "Edit src/clock.ts", canAlways: true });

    expect(latest()?.question).toEqual({ action: "Edit src/clock.ts", canAlways: true });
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
    const asked = runs[0].task.ask({ action: "Run npm test", canAlways: false });
    await vi.waitFor(() => expect(questions()).toHaveLength(1));
    const { id } = questions()[0];

    expect(questions()[0]).toEqual({ id, action: "Run npm test", canAlways: false, answer: null });
    expect(statuses().at(-1)).toBe("blocked");

    const answered = (questionId: string) =>
      cribWith(tasks, runner.id, {
        status: "blocked",
        question: { id: questionId, action: "Run npm test", canAlways: false, answer: "no" },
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
    void runs[0].task.ask({ action: "x".repeat(1000), canAlways: false });
    await vi.waitFor(() => expect(questions()).toHaveLength(1));

    expect(questions()[0].action).toHaveLength(limits.action);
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
    const { taskRunner, runs, states } = startRunner();

    taskRunner.look(cribWith([{ id: "old", title: "Half done", state: "active", order: 0 }]));

    await vi.waitFor(() => expect(states()).toEqual(["old:failed"]));
    expect(runs).toHaveLength(0);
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

  it("answers no for the person and finishes its writes when stopped", async () => {
    const { taskRunner, runs, states } = startRunner();

    taskRunner.look(cribWith([{ id: "t", title: "Fix it", state: "queued", order: 0 }]));
    const asked = runs[0].task.ask({ action: "Run rm -rf build", canAlways: false });
    await taskRunner.stop();

    expect(await asked).toBe("no");

    expect(states().at(-1)).toBe("t:failed");
  });
});
