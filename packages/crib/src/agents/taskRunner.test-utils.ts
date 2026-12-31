import { vi } from "vitest";

import { olderTaskDefaults } from "@punktown/models";

import type { StoredBrief } from "../briefs/briefs";
import type { KeepsakeStore } from "../firestore/keepsakeStore";
import type { RunnerWrites } from "../firestore/runnerWrites";
import type { TaskWrites } from "../firestore/taskWrites";
import { island } from "../ground/town/town.test-utils";
import type { KeyRing } from "../keys/keyRing";
import type { RunnerIdentity } from "../runner/runnerDuties";
import type { QueuedTask, RunningCrib, StoredCritter } from "../runningCrib";
import { sampleCrib } from "../sampleCrib.test-utils";
import type { AgentOutcome, AgentTask } from "./agentTask";
import type { AgentTurns } from "./agentTurns";
import type { AgentChoice } from "./knownAgents";
import type { MergeWork } from "./merging";
import { createTaskRunner, type TaskRunner } from "./taskRunner";
import type { UndoWork } from "./undoing";
import type { Workplaces } from "./workplace";
import type { WorkState } from "./workState";

export const runner: RunnerIdentity = {
  id: "terminal-1",
  uid: "sam-uid",
  displayName: "Sam",
  kind: "cli",
  home: "burrow",
  capacity: 1,
};
export const claude: AgentChoice = { kind: "chosen", label: "Claude", launch: ["claude-acp"] };
/** Every runner a test started, for `stopStarted` to stop after it. */
const started: TaskRunner[] = [];

export const toppedUp = { hunger: 80, energy: 80, fun: 80, social: 80, hygiene: 80, comfort: 80 };

/** A task for the checkout's critter, as a test gives it: new work unless it says otherwise. */
export type GivenTask = Omit<
  QueuedTask,
  "critterId" | "updatedAtMs" | keyof typeof olderTaskDefaults
> &
  Partial<Pick<QueuedTask, keyof typeof olderTaskDefaults>>;

/**
 * The sample crib with the checkout's critter, held by `holder`, and `tasks`
 * for it. The critter is done with any earlier task and its needs are topped
 * up, unless `critter` says otherwise.
 */
export const cribWith = (
  tasks: GivenTask[],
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
    tasks: tasks.map((task) => ({
      ...olderTaskDefaults,
      ...task,
      critterId: "burrow",
      updatedAtMs: 0,
    })),
  };
};

/** A task runner whose agent the test drives by hand. */
export const startRunner = (
  agent: AgentChoice = claude,
  writeStatus: RunnerWrites["setStatus"] = async () => {},
  workplace?: Workplaces,
  turns?: AgentTurns,
  undo?: UndoWork,
  merge?: MergeWork,
  brief?: () => Promise<StoredBrief | null>,
  keys?: KeyRing,
) => {
  const runs: {
    launch: readonly string[];
    task: AgentTask;
    finish: (outcome: AgentOutcome) => void;
  }[] = [];
  const work: WorkState[] = [];
  const setStatus = vi.fn<RunnerWrites["setStatus"]>(writeStatus);
  const setActivity = vi.fn<RunnerWrites["setActivity"]>(async () => {});
  const setErrand = vi.fn<RunnerWrites["setErrand"]>(async () => {});
  const setQuestion = vi.fn<RunnerWrites["setQuestion"]>(async () => {});
  const setQuiet = vi.fn<RunnerWrites["setQuiet"]>(async () => {});
  const moves: string[] = [];
  const setState = vi.fn<TaskWrites["setState"]>(async (_cribId, taskId, state) => {
    moves.push(`${taskId}:${state}`);
  });
  const end = vi.fn<TaskWrites["end"]>(async (_cribId, taskId, { state }) => {
    moves.push(`${taskId}:${state}`);
  });
  const heard = vi.fn<TaskWrites["heard"]>(async () => {});
  const keepSession = vi.fn<TaskWrites["keepSession"]>(async () => {});
  const answerUndo = vi.fn<TaskWrites["answerUndo"]>(async () => {});
  const answerMerge = vi.fn<TaskWrites["answerMerge"]>(async () => {});
  const withdraw = vi.fn<TaskWrites["withdraw"]>(async () => {});
  const askToStop = vi.fn<TaskWrites["askToStop"]>(async () => {});
  const leaveKeepsake = vi.fn<KeepsakeStore["leave"]>(async () => {});
  const taskRunner = createTaskRunner({
    cribId: "crib-1",
    critterId: "burrow",
    runner,
    cwd: "/work/burrow",
    home: () => island,
    workplace,
    brief,
    emptyFolder: async () => "/empty",
    turns,
    keys,
    undo,
    merge,
    agent,
    mcpServers: () => [],
    // Like a real agent, it stops when told to.
    runAgent: (launch, task) =>
      new Promise((finish) => {
        runs.push({ launch, task, finish });
        task.signal.addEventListener("abort", () =>
          finish({ ok: false, summary: "Stopped before it finished." }),
        );
      }),
    writes: { setStatus, setActivity, setErrand, setQuestion, setQuiet },
    tasks: { setState, end, heard, keepSession, answerUndo, answerMerge, withdraw, askToStop },
    keepsakes: { leave: leaveKeepsake },
    onWork: (state) => work.push(state),
  });

  started.push(taskRunner);

  const states = () => [...moves];
  const statuses = () => setStatus.mock.calls.map(([, , change]) => change.status);

  const activities = () => setActivity.mock.calls.map(([, , , activity]) => activity);
  const errands = () => setErrand.mock.calls.map(([, , , errand]) => errand);
  const questions = () => setQuestion.mock.calls.map(([, , , question]) => question);

  return {
    taskRunner,
    runs,
    latest: () => work.at(-1),
    states,
    statuses,
    activities,
    errands,
    questions,
    setQuiet,
    end,
    heard,
    keepSession,
    leaveKeepsake,
    answerUndo,
    answerMerge,
    withdraw,
    askToStop,
  };
};

/** Stops every runner the last test started, and waits for their last writes. */
export const stopStarted = async (): Promise<void> => {
  await Promise.all(started.splice(0).map((each) => each.stop()));
};
