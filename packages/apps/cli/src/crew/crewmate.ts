import type { McpServer } from "@agentclientprotocol/sdk";

import type { Crewmate, RunnerIdentity } from "@cribbit/crib";
import {
  type AgentChoice,
  type AgentOutcome,
  type AgentTask,
  type AgentTurns,
  createTaskRunner,
  pluginServers,
  type TaskRunner,
  type TaskRunnerOptions,
  type Workplaces,
  type WorkState,
} from "@cribbit/crib/agents";
import type { StoredPlugin } from "@cribbit/crib/firestore";
import type { HostCribTools } from "@cribbit/crib/tools";

import type { SignedIn } from "../plugins/pluginSignIns";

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
  /** The crib's plugins, as they now stand. */
  readonly plugins: () => readonly StoredPlugin[];
  readonly signIntoPlugins?: (servers: readonly McpServer[]) => Promise<SignedIn>;
  /** The plugins someone has been told need signing in, so the crew says each once. */
  readonly toldToSignIn: Set<string>;
  readonly writes: TaskRunnerOptions["writes"];
  readonly tasks: TaskRunnerOptions["tasks"];
  readonly keepsakes?: TaskRunnerOptions["keepsakes"];
  /** Takes a task's changes back in the checkout, from the checkpoints kept around it. */
  readonly undo?: TaskRunnerOptions["undo"];
  readonly onWork: (work: WorkState) => void;
};

/** A crewmate at work: its task runner, with the crib's tools hosted for its agent. */
export type CrewmateAtWork = Pick<TaskRunner, "look" | "answer" | "note" | "stop">;

/**
 * Where the checkout's own critter does a task: in the checkout, but for
 * work delivered as a pull request, which needs a branch of its own, so it's
 * done apart as a crewmate's is, leaving the person's checkout be.
 */
const ownPlace = (
  checkout: string,
  inCheckout: Workplaces | undefined,
  apart: Workplaces | undefined,
): Workplaces | undefined =>
  apart === undefined
    ? inCheckout
    : async (task) =>
        task.pullRequest === true
          ? apart(task)
          : (inCheckout?.(task) ?? { cwd: checkout, brief: "", leave: async () => null });

const messageOf = (error: unknown): string => {
  return error instanceof Error ? error.message : String(error);
};

/**
 * Puts one of the checkout's crew to work: hosts the crib's tools for its
 * agent, as itself, and works through its tasks, in the checkout for the
 * checkout's own critter and in a workplace of each task's own for a
 * crewmate. Stopping it stops the work, then the tools.
 */
export const startCrewmate = (options: CrewmateOptions): CrewmateAtWork => {
  const { cribId, uid, crewmate, toldToSignIn } = options;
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
      const servers = pluginServers(options.plugins(), own);
      const signedIn = (await options.signIntoPlugins?.(servers)) ?? {
        servers,
        needSignIn: [],
      };

      signedIn.needSignIn
        .filter(({ name }) => !toldToSignIn.has(name))
        .forEach(({ name }) => {
          toldToSignIn.add(name);
          taskRunner.note(
            `${name} needs you to sign in before agents can use it: run cribbit plugins sign-in "${name}".`,
          );
        });

      return [...own, ...signedIn.servers];
    },
    runAgent: options.runAgent,
    turns: options.turns,
    writes: options.writes,
    tasks: options.tasks,
    keepsakes: options.keepsakes,
    undo: options.undo,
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
