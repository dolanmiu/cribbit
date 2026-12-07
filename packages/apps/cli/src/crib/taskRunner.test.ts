// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import type { QueuedTask, RunnerIdentity, RunningCrib } from "@cribbit/crib";
import type { RunnerWrites, TaskWrites } from "@cribbit/crib/firestore";
import { sampleCrib } from "@cribbit/crib/testing/sampleCrib";

import type { AgentChoice } from "../agents/agentChoice";
import type { AgentOutcome, AgentTask } from "../agents/agentTask";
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

/** The sample crib with the checkout's critter, held by `holder`, and `tasks` for it. */
function cribWith(
  tasks: Omit<QueuedTask, "critterId">[],
  holder: string | null = runner.id,
): RunningCrib {
  const crib = sampleCrib();

  return {
    ...crib,
    critters: [
      ...crib.critters,
      { ...crib.critters[2], id: "burrow", home: "burrow", runner: holder },
    ],
    tasks: tasks.map((task) => ({ ...task, critterId: "burrow" })),
  };
}

/** A task runner whose agent the test drives by hand. */
function startRunner(
  agent: AgentChoice = claude,
  writeStatus: RunnerWrites["setStatus"] = async () => {},
) {
  const runs: { task: AgentTask; finish: (outcome: AgentOutcome) => void }[] = [];
  const work: WorkState[] = [];
  const setStatus = vi.fn<RunnerWrites["setStatus"]>(writeStatus);
  const setState = vi.fn<TaskWrites["setState"]>(async () => {});
  const taskRunner = createTaskRunner({
    cribId: "crib-1",
    critterId: "burrow",
    runner,
    cwd: "/work/burrow",
    agent,
    // Like a real agent, it stops when told to.
    runAgent: (_launch, task) =>
      new Promise((finish) => {
        runs.push({ task, finish });
        task.signal.addEventListener("abort", () =>
          finish({ ok: false, summary: "Stopped before it finished." }),
        );
      }),
    writes: { setStatus },
    tasks: { setState },
    onWork: (state) => work.push(state),
  });

  started.push(taskRunner);

  const states = () => setState.mock.calls.map(([, taskId, state]) => `${taskId}:${state}`);
  const statuses = () => setStatus.mock.calls.map(([, , change]) => change.status);

  return { taskRunner, runs, latest: () => work.at(-1), states, statuses };
}

afterEach(async () => {
  await Promise.all(started.splice(0).map((each) => each.stop()));
});

describe("createTaskRunner", () => {
  it("works through the critter's tasks in order, moving each and the critter along", async () => {
    const { taskRunner, runs, latest, states, statuses } = startRunner();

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
    expect(statuses()).toEqual(["working", "complete", "working"]);
    expect(latest()?.activity).toEqual([
      "Started: Fix the flaky test",
      "Run npm test",
      "Done: Fixed the race.",
      "Started: Tidy the README",
    ]);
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
