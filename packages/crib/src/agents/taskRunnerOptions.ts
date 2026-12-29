import type { McpServer } from "@agentclientprotocol/sdk";

import type { StoredBrief } from "../briefs/briefs";
import type { KeepsakeStore } from "../firestore/keepsakeStore";
import type { RunnerWrites } from "../firestore/runnerWrites";
import type { TaskWrites } from "../firestore/taskWrites";
import type { HomePlan } from "../ground/town/homePlan";
import type { KeyRing } from "../keys/keyRing";
import type { RunnerIdentity } from "../runner/runnerDuties";
import type { RunningCrib } from "../runningCrib";
import type { AgentOutcome, AgentTask, PermissionAnswer } from "./agentTask";
import type { AgentTurns } from "./agentTurns";
import type { Errands } from "./errands";
import type { AgentChoice } from "./knownAgents";
import type { MergeWork } from "./merging";
import type { UndoWork } from "./undoing";
import type { Workplaces } from "./workplace";
import type { WorkState } from "./workState";

/** Everything the task runner reaches outside itself, so tests can stand in for each. */
export type TaskRunnerOptions = {
  readonly cribId: string;
  readonly critterId: string;
  readonly runner: RunnerIdentity;
  readonly cwd: string;
  /**
   * Where each task is done instead of `cwd`, for a crewmate, which works
   * apart from the checkout so it can work alongside its crew.
   */
  readonly workplace?: Workplaces;
  /**
   * Who the critter is, as the person running it says, read as each task
   * starts. Left out, its agent works at a computer as it comes.
   */
  readonly brief?: () => Promise<StoredBrief | null>;
  /** An empty folder on this computer, where a critter at a writing desk works. */
  readonly emptyFolder?: () => Promise<string>;
  readonly agent: AgentChoice;
  /**
   * Tools the agent gets for a task: the crib's own, and its plugins as they
   * stand when the task starts, so one added while the agent works is there
   * for its next. Signing in to the plugins can take a moment, so it may wait.
   */
  readonly mcpServers: () => readonly McpServer[] | Promise<readonly McpServer[]>;
  readonly runAgent: (launch: readonly string[], task: AgentTask) => Promise<AgentOutcome>;
  /**
   * This computer's turns to run an agent, which a task waits for before its
   * agent starts. Left out, every task starts as soon as it's next.
   */
  readonly turns?: AgentTurns;
  /**
   * This computer's API keys, one of which a task waits for once those it
   * could use have used their quota. Left out, its agent signs in itself.
   */
  readonly keys?: KeyRing;
  readonly writes: Pick<
    RunnerWrites,
    "setStatus" | "setActivity" | "setErrand" | "setQuestion" | "setQuiet"
  >;
  readonly tasks: Pick<
    TaskWrites,
    | "setState"
    | "end"
    | "heard"
    | "keepSession"
    | "answerUndo"
    | "answerMerge"
    | "withdraw"
    | "askToStop"
  >;
  /**
   * Takes a finished task's changes back where the critter works, when
   * someone asks. Left out, the runner answers that it can't.
   */
  readonly undo?: UndoWork;
  /**
   * Merges the pull request accepted work was delivered in, in a crib that
   * merges accepted work. Left out, the runner answers that it can't.
   */
  readonly merge?: MergeWork;
  /**
   * Where a pull request the work was delivered in is left, as the task's
   * keepsake, so the meadow links to it. Left out, the report alone says.
   */
  readonly keepsakes?: Pick<KeepsakeStore, "leave">;
  /** The walls the household has built, which the critter walks round to its tools; none if left out. */
  readonly home?: () => HomePlan;
  readonly onWork: (work: WorkState) => void;
};

export type TaskRunner = {
  /** Looks at the crib as it now stands, taking up the critter's next task if it can. */
  readonly look: (crib: RunningCrib) => void;
  /**
   * The critter's errands, which the crib's tools and the plugins' go
   * through, so each waits until the critter has walked to where it's used.
   */
  readonly errands: Errands;
  /** Answers the question the agent is waiting on, here in the terminal. */
  readonly answer: (answer: PermissionAnswer) => void;
  /** Adds a line to what the person sees of the agent, for work done beside its tasks. */
  readonly note: (line: string) => void;
  /** Stops the task under way, and resolves once its last writes are made. */
  readonly stop: () => Promise<void>;
};
