import type { McpServer } from "@agentclientprotocol/sdk";

import { roleOffWork } from "../briefs/briefs";
import type { Crewmate } from "../checkouts/crew";
import type { BriefStore } from "../firestore/briefStore";
import type { ConsultStore } from "../firestore/consultStore";
import type { HireStore } from "../firestore/hireStore";
import type { MemoryStore } from "../firestore/memoryStore";
import type { StoredPlugin } from "../firestore/pluginStore";
import type { ScheduleStore } from "../firestore/scheduleStore";
import { furnitureSpecs } from "../furniture/catalogue";
import type { HomePlan } from "../ground/town/homePlan";
import { keyed } from "../keys/keyed";
import type { KeyRing } from "../keys/keyRing";
import type { PluginRelay, RelayPlugins } from "../plugins/pluginRelay";
import type { ReadPlugins } from "../plugins/sourceReader";
import type { RunnerIdentity } from "../runner/runnerDuties";
import type { CallKind, SpendLedger } from "../spending/ledger";
import { metered, type RunAgent } from "../spending/metered";
import type { HostCribTools } from "../tools/cribToolsOn";
import type { ReadSources } from "../views/sourceTrouble";
import type { AgentTurns } from "./agentTurns";
import { startAnswering } from "./answering";
import { askingFirst } from "./askingFirst";
import { startHiring } from "./hiring";
import type { AgentChoice } from "./knownAgents";
import { type OwnTimeMeans, startOwnTime } from "./ownTime";
import { pluginServers } from "./pluginServers";
import { startScheduling } from "./scheduling";
import { createTaskRunner } from "./taskRunner";
import type { TaskRunner, TaskRunnerOptions } from "./taskRunnerOptions";
import { startViewKeeping, type ViewKeepingMeans } from "./viewKeeping";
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
  /** Who each critter is, as the person running it says, which its agent is told with every task. */
  readonly briefs?: Pick<BriefStore, "read">;
  /** An empty folder on this computer, where a critter at a writing desk works. */
  readonly emptyFolder?: () => Promise<string>;
  /**
   * What critters walk over and ask each other, and what each remembers, to
   * answer from. Without them, `briefs` and `emptyFolder`, it never answers.
   */
  readonly consults?: Pick<ConsultStore, "watch" | "answer">;
  readonly memories?: Pick<MemoryStore, "read" | "unfile">;
  /** Who works for whom, which its agent has its say in. Without it, `briefs` and `emptyFolder`, no offer is answered. */
  readonly hires?: Pick<HireStore, "answer">;
  /** When each critter works. Without it, and `emptyFolder`, it only does what it's given. */
  readonly schedules?: ScheduleStore;
  /** What a critter does with its own time. Without it, and `emptyFolder`, it only sees to its needs. */
  readonly ownTime?: OwnTimeMeans;
  readonly agent: AgentChoice;
  readonly runAgent: RunAgent;
  /** Where what each call of its agent cost is written down. Without it, only its tasks say. */
  readonly spending?: Pick<SpendLedger, "add">;
  /** This computer's API keys, for its agent to use while each has some of its quota left. */
  readonly keys?: KeyRing;
  /** This computer's turns to run an agent, which each task waits for. */
  readonly turns?: AgentTurns;
  readonly hostCribTools: HostCribTools;
  /** The crib's plugins, as they now stand; none where the runner doesn't give agents them yet. */
  readonly plugins?: () => readonly StoredPlugin[];
  readonly signIntoPlugins?: (servers: readonly McpServer[]) => Promise<SignedIn>;
  /** Passes the plugins on through the critter, which walks to where each is used. */
  readonly relayPlugins: RelayPlugins;
  /** Reads what the crib's plugins hold for the views its agent builds, from this computer. */
  readonly readPlugins: ReadPlugins;
  /** What keeps the views its agent builds current. Without it, nothing reads them again. */
  readonly viewKeeping?: ViewKeepingMeans;
  /** The walls the household has built, as they now stand, which the critter walks round. */
  readonly home?: () => HomePlan;
  /** What to tell someone of a plugin that needs them to sign in, by the runner's own means. */
  readonly signInNote?: (name: string) => string;
  /** What someone has been told a plugin needs, so the crew says each thing once between them. */
  readonly told?: Set<string>;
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
 *
 * What stands in the crib is what its agent can do: a plugin with nowhere to
 * be used, such as a calendar's in a crib with no calendar, is left out until
 * the household buys the piece. The rest are passed on through the critter.
 *
 * It answers its neighbours too, when their critters walk over to ask
 * something (`startAnswering`), whether or not it has a task in hand, decides
 * who it works for and who works for it (`startHiring`), keeps
 * to the schedule its person gave it (`startScheduling`), keeps the views its
 * agent built current (`startViewKeeping`), and with nothing to do, decides
 * for itself what to do about it (`startOwnTime`).
 */
export const startCrewmate = (options: CrewmateOptions): CrewmateAtWork => {
  const { cribId, uid, crewmate, briefs } = options;
  const told = options.told ?? new Set<string>();
  const signInNote =
    options.signInNote ??
    ((name: string) => `${name} needs you to sign in before agents can use it.`);
  let relay: PluginRelay | null = null;
  let name = crewmate.name;

  const noteOnce = (line: string): void => {
    if (!told.has(line)) {
      told.add(line);
      taskRunner.note(line);
    }
  };

  /** Its agent, with each call written down as one of `kind`, and using this computer's keys. */
  const runAgentFor = (kind: CallKind): RunAgent => {
    const { spending, keys } = options;
    const runAgent = askingFirst(options.runAgent);
    const counted =
      spending === undefined
        ? runAgent
        : metered(runAgent, kind, {
            ledger: spending,
            cribId,
            critterId: crewmate.id,
            critter: () => name,
            onProblem: (error) =>
              noteOnce(`Couldn't write down what that cost: ${messageOf(error)}`),
          });

    return keys === undefined ? counted : keyed(counted, keys, noteOnce);
  };

  /** Hangs up on the plugins the last task used. */
  const stopRelay = async (): Promise<void> => {
    const last = relay;

    relay = null;
    await last?.stop();
  };

  /** The crib's plugins this task's agent can use, each passed on through the critter. */
  const relayed = async (own: readonly McpServer[]): Promise<readonly McpServer[]> => {
    const { errands } = taskRunner;
    const plugins = options.plugins?.() ?? [];
    const all = pluginServers(plugins, own);
    const pieces = new Map(all.map(({ name }, index) => [name, plugins[index].piece]));
    const usable = all.filter(({ name }) => {
      const piece = pieces.get(name) ?? "letterbox";
      const why = errands.whyNot({ kind: piece });

      if (why !== null) {
        noteOnce(`${name} is used at the ${furnitureSpecs[piece].name.toLowerCase()}. ${why}`);
      }

      return why === null;
    });

    if (usable.length === 0) {
      return [];
    }

    const { servers, needSignIn } = (await options.signIntoPlugins?.(usable)) ?? {
      servers: usable,
      needSignIn: [],
    };

    needSignIn.forEach(({ name }) => noteOnce(signInNote(name)));

    const placed = servers.map((server) => ({
      server,
      piece: pieces.get(server.name) ?? "letterbox",
    }));

    await stopRelay();
    relay = await options.relayPlugins(placed, errands);
    relay.problems.forEach(taskRunner.note);

    return relay.servers;
  };

  const taskRunner = createTaskRunner({
    cribId,
    critterId: crewmate.id,
    runner: options.runner,
    cwd: options.checkout,
    workplace: crewmate.inCheckout
      ? ownPlace(options.checkout, options.checkoutPlace, options.workplace)
      : options.workplace,
    brief: briefs && (() => briefs.read(cribId, crewmate.id)),
    emptyFolder: options.emptyFolder,
    agent: options.agent,
    mcpServers: async () => {
      const own = await cribTools;

      return [...own, ...(await relayed(own))];
    },
    runAgent: runAgentFor("task"),
    turns: options.turns,
    keys: options.keys,
    writes: options.writes,
    tasks: options.tasks,
    keepsakes: options.keepsakes,
    undo: options.undo,
    merge: options.merge,
    home: options.home,
    onWork: (work) => {
      // Nothing holds a line open to a plugin between tasks.
      if (work.task === null) {
        stopRelay().catch(() => {});
      }

      options.onWork(work);
    },
  });
  const readSources: ReadSources = (spec, older) =>
    options.readPlugins(options.plugins?.() ?? [], spec, older);
  const hosting = options.hostCribTools(
    { cribId, critterId: crewmate.id, uid },
    taskRunner.errands,
    readSources,
  );
  // Tools that couldn't be hosted leave the agent with its plugins, and say so once.
  const cribTools = hosting.then(
    ({ servers }) => servers,
    (error: unknown) => {
      taskRunner.note(`The town's tools couldn't start: ${messageOf(error)}`);
      return [];
    },
  );

  const { consults, hires, memories, schedules, ownTime, emptyFolder, agent } = options;
  const launch = agent.kind === "chosen" ? agent.launch : null;
  const answering =
    consults === undefined ||
    memories === undefined ||
    briefs === undefined ||
    emptyFolder === undefined
      ? null
      : startAnswering({
          cribId,
          critterId: crewmate.id,
          uid,
          runnerId: options.runner.id,
          launch,
          runAgent: runAgentFor("answer"),
          emptyFolder,
          consults,
          memory: () => memories.read(cribId, crewmate.id),
          brief: () => briefs.read(cribId, crewmate.id),
          receive: taskRunner.errands.receive,
          onNote: taskRunner.note,
        });
  const hiring =
    hires === undefined || briefs === undefined || emptyFolder === undefined
      ? null
      : startHiring({
          cribId,
          critterId: crewmate.id,
          uid,
          runnerId: options.runner.id,
          launch,
          runAgent: runAgentFor("hire"),
          emptyFolder,
          hires,
          brief: (critterId) => briefs.read(cribId, critterId),
          onNote: taskRunner.note,
        });
  const scheduling =
    schedules === undefined || emptyFolder === undefined
      ? null
      : startScheduling({
          cribId,
          critterId: crewmate.id,
          uid,
          runnerId: options.runner.id,
          launch,
          runAgent: runAgentFor("schedule"),
          emptyFolder,
          schedules,
          onNote: taskRunner.note,
        });
  const onItsOwn =
    ownTime === undefined || emptyFolder === undefined
      ? null
      : startOwnTime({
          ...ownTime,
          cribId,
          critterId: crewmate.id,
          uid,
          runner: options.runner,
          launch,
          runAgent: runAgentFor("ownTime"),
          emptyFolder,
          role: async () =>
            roleOffWork(name, (await briefs?.read(cribId, crewmate.id)) ?? null, uid),
          onNote: taskRunner.note,
        });

  const keepingViews =
    options.viewKeeping === undefined
      ? null
      : startViewKeeping({
          ...options.viewKeeping,
          cribId,
          critterId: crewmate.id,
          uid,
          runnerId: options.runner.id,
          readSources,
          onNote: taskRunner.note,
        });
  let unfiled = false;

  return {
    look: (crib) => {
      const critter = crib.critters.find(({ id }) => id === crewmate.id);

      name = critter?.name ?? name;

      // Only whoever holds the critter may change what it remembers.
      if (!unfiled && critter?.runner === options.runner.id) {
        unfiled = true;
        memories
          ?.unfile(cribId, uid, crewmate.id)
          .catch((error: unknown) =>
            taskRunner.note(`Couldn't move its memory out of the cabinet: ${messageOf(error)}`),
          );
      }

      taskRunner.look(crib);
      answering?.look(crib);
      hiring?.look(crib);
      scheduling?.look(crib);
      onItsOwn?.look(crib);
      keepingViews?.look(crib);
    },
    answer: taskRunner.answer,
    note: taskRunner.note,
    stop: async () => {
      keepingViews?.stop();
      await Promise.all([
        taskRunner.stop(),
        answering?.stop(),
        hiring?.stop(),
        scheduling?.stop(),
        onItsOwn?.stop(),
      ]);
      await stopRelay().catch(() => {});
      await hosting.then(({ stop }) => stop()).catch(() => {});
    },
  };
};
