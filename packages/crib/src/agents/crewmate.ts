import type { McpServer } from "@agentclientprotocol/sdk";

import type { Crewmate } from "../checkouts/crew";
import type { StoredPlugin } from "../firestore/pluginStore";
import type { RunnerIdentity } from "../runner/runnerDuties";
import type { HostCribTools } from "../tools/cribToolsOn";
import type { AgentOutcome, AgentTask } from "./agentTask";
import type { AgentTurns } from "./agentTurns";
import type { AgentChoice } from "./knownAgents";
import { pluginServers } from "./pluginServers";
import { createTaskRunner } from "./taskRunner";
import type { TaskRunner, TaskRunnerOptions } from "./taskRunnerOptions";
import { ownPlace, type Workplaces } from "./workplace";
import type { WorkState } from "./workState";

/** The plugins an agent can use as they stand, and those that need someone to sign in first. */
export type SignedIn = {
  readonly servers: McpServer[];
  readonly needSignIn: McpServer[];
};

/** One critter of the checkout's crew, and what it shares with the rest of the crew. */
export type CrewmateOptions = {
  readonly cribId: string;
  readonly uid: string;
  readonly runner: RunnerIdentity;
  readonly crewmate: Crewmate;
  /** The checkout's top folder, where its own critter works. */
  readonly checkout: string;
  /** Where a crewmate does each task, apart from the checkout. */
  readonly workplace?: Workplaces;
  /** The checkout itself, as where its own critter does each task, measured with git. */
  readonly checkoutPlace?: Workplaces;
  readonly agent: AgentChoice;
  readonly runAgent: (launch: readonly string[], task: AgentTask) => Promise<AgentOutcome>;
  /** This computer's turns to run an agent, which each task waits for. */
  readonly turns?: AgentTurns;
  readonly hostCribTools: HostCribTools;
  /** The crib's plugins, as they now stand; none where the runner doesn't give agents them yet. */
  readonly plugins?: () => readonly StoredPlugin[];
  readonly signIntoPlugins?: (servers: readonly McpServer[]) => Promise<SignedIn>;
  /** What to tell someone of a plugin that needs them to sign in, by the runner's own means. */
  readonly signInNote?: (name: string) => string;
  /** The plugins someone has been told need signing in, so the crew says each once. */
  readonly toldToSignIn?: Set<string>;
  readonly writes: TaskRunnerOptions["writes"];
  readonly tasks: TaskRunnerOptions["tasks"];
  readonly keepsakes?: TaskRunnerOptions["keepsakes"];
  /** Takes a task's changes back in the checkout, from the checkpoints kept around it. */
  readonly undo?: TaskRunnerOptions["undo"];
  /** Merges accepted work's pull request, from the computer that opened it. */
  readonly merge?: TaskRunnerOptions["merge"];
  readonly onWork: (work: WorkState) => void;
};

/** A crewmate at work: its task runner, with the crib's tools hosted for its agent. */
export type CrewmateAtWork = Pick<TaskRunner, "look" | "answer" | "note" | "stop">;

const messageOf = (error: unknown): string => {
  return error instanceof Error ? error.message : String(error);
};

/**
 * Puts one of the checkout's crew to work: hosts the crib's tools for its
 * agent, as itself, and works through its tasks, in the checkout for the
 * checkout's own critter and in a workplace of each task's own for a
 * crewmate. Stopping it stops the work, then the tools. The terminal and the
 * desktop app both run their crews so.
 */
export const startCrewmate = (options: CrewmateOptions): CrewmateAtWork => {
  const { cribId, uid, crewmate } = options;
  const toldToSignIn = options.toldToSignIn ?? new Set<string>();
  const signInNote =
    options.signInNote ??
    ((name: string) => `${name} needs you to sign in before agents can use it.`);
  // Each piece the agent works at through them sends its critter there.
  const hosting = options.hostCribTools({ cribId, critterId: crewmate.id, uid }, (furnitureId) =>
    taskRunner.visit(furnitureId),
  );
  // Tools that couldn't be hosted leave the agent with its plugins, and say so once.
  const cribTools = hosting.then(
    ({ servers }) => servers,
    (error: unknown) => {
      taskRunner.note(`The crib's tools couldn't start: ${messageOf(error)}`);
      return [];
    },
  );

  const taskRunner = createTaskRunner({
    cribId,
    critterId: crewmate.id,
    runner: options.runner,
    cwd: options.checkout,
    workplace: crewmate.inCheckout
      ? ownPlace(options.checkout, options.checkoutPlace, options.workplace)
      : options.workplace,
    agent: options.agent,
    mcpServers: async () => {
      const own = await cribTools;
      const servers = pluginServers(options.plugins?.() ?? [], own);
      const signedIn = (await options.signIntoPlugins?.(servers)) ?? {
        servers,
        needSignIn: [],
      };

      signedIn.needSignIn
        .filter(({ name }) => !toldToSignIn.has(name))
        .forEach(({ name }) => {
          toldToSignIn.add(name);
          taskRunner.note(signInNote(name));
        });

      return [...own, ...signedIn.servers];
    },
    runAgent: options.runAgent,
    turns: options.turns,
    writes: options.writes,
    tasks: options.tasks,
    keepsakes: options.keepsakes,
    undo: options.undo,
    merge: options.merge,
    onWork: options.onWork,
  });

  return {
    look: taskRunner.look,
    answer: taskRunner.answer,
    note: taskRunner.note,
    stop: async () => {
      await taskRunner.stop();
      await hosting.then(({ stop }) => stop()).catch(() => {});
    },
  };
};
