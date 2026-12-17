import type { McpServer } from "@agentclientprotocol/sdk";
import type { Firestore } from "firebase/firestore";
import { randomUUID } from "node:crypto";

import { crewOf, leastBusy, nextOrder, type RunningCrib } from "@cribbit/crib";
import {
  type AgentChoice,
  type AgentOutcome,
  type AgentTask,
  type AgentTurns,
  idleWork,
  type MergeWork,
  type PermissionAnswer,
  type SignedIn,
  startChatter,
  startCrewmate,
  type UndoWork,
  type Workplaces,
  type WorkState,
} from "@cribbit/crib/agents";
import {
  createBoardStore,
  createChatStore,
  createFurnishingsStore,
  createKeepsakeStore,
  createPluginStore,
  createRunnerWrites,
  createSheetStore,
  createTaskWrites,
  moveIn,
  runCrib,
  type StoredPlugin,
} from "@cribbit/crib/firestore";
import type { HostCribTools } from "@cribbit/crib/tools";

import type { BrowserSignIn } from "./account/browserSignIn";
import type { TerminalAccount, TerminalAccounts } from "./account/terminalAccounts";
import { chooseCrib, type CribChoice } from "./crib/chooseCrib";
import { startHookRefresher } from "./crib/hookRefresher";
import { terminalRunner } from "./crib/terminalRunner";
import type { Checkout } from "./home/checkout";

/** How far the terminal has got, which is all its screen shows. */
export type TerminalStep =
  | { readonly kind: "starting" }
  | { readonly kind: "signingIn"; readonly url: string }
  | { readonly kind: "noCrib"; readonly webUrl: string }
  /** They're in more than one crib and nothing said which, or `--crib` named none of them. */
  | {
      readonly kind: "whichCrib";
      readonly choice: Extract<CribChoice, { kind: "unsure" | "unknown" }>;
    }
  | {
      readonly kind: "running";
      readonly account: TerminalAccount;
      readonly checkout: Checkout;
      readonly crib: RunningCrib;
      readonly runnerId: string;
      /** What each of the checkout's crew is up to, its own critter first. */
      readonly crew: readonly CrewWork[];
    }
  | { readonly kind: "failed"; readonly message: string };

/** What one of the checkout's crew is up to. */
export type CrewWork = {
  readonly critterId: string;
  readonly work: WorkState;
};

/** Everything the terminal reaches outside itself, so tests can stand in for each. */
export type TerminalServices = {
  readonly accounts: TerminalAccounts;
  readonly db: Firestore;
  readonly webUrl: string;
  readonly checkout: Checkout;
  /** Which of their cribs to run, by name or id, as `--crib` said it. */
  readonly crib?: string;
  readonly startSignIn: (webUrl: string) => Promise<BrowserSignIn>;
  readonly openInBrowser: (url: string) => void;
  /** The agent that works through the critter's tasks, or why there is none. */
  readonly agent: AgentChoice;
  readonly runAgent: (launch: readonly string[], task: AgentTask) => Promise<AgentOutcome>;
  /**
   * This computer's turns to run an agent, shared with every other runner on
   * it, which each task waits for. Left out, every task starts when it's next.
   */
  readonly turns?: AgentTurns;
  /** Hosts the crib's tools here for the critter's agent, as `HostCribTools` says. */
  readonly hostCribTools: HostCribTools;
  /**
   * The crib's plugins with this computer's sign-ins to them, and those
   * left out until someone signs in. Leave it out to hand them on as they are.
   */
  readonly signIntoPlugins?: (servers: readonly McpServer[]) => Promise<SignedIn>;
  /**
   * How many critters live in the checkout, each an agent at work at once,
   * and where the crewmates past its own critter do each task, apart from
   * the checkout. Left out, the checkout's own critter works alone.
   */
  readonly crew?: { readonly size: number; readonly workplace: Workplaces };
  /**
   * The checkout itself, as where its own critter does each task, measuring
   * what each did with git for its report. Left out, its reports say only
   * what its agent said.
   */
  readonly checkoutPlace?: Workplaces;
  /** Takes a task's changes back in the checkout, when someone in the meadow asks. */
  readonly undo?: UndoWork;
  /** Merges accepted work's pull request, in a crib that merges accepted work. */
  readonly merge?: MergeWork;
  /** A task to add to the least busy crewmate's queue once the terminal is in the crib. */
  readonly queue?: string;
  /**
   * Whether to queue the critter's agent a task to look each hook it wired up
   * again when it comes due. Each is an agent's turn, which costs tokens.
   */
  readonly refresh: boolean;
  /**
   * Whether the critter's agent chats with its neighbours' on its social
   * breaks. Each line is an agent's turn, which costs tokens.
   */
  readonly chats: boolean;
  /** An empty folder the agent chats from, so it has nothing to look at. */
  readonly chatFolder: string;
};

/** How often the terminal sees whether a wired-up hook is due, since time passing writes nothing. */
const lookForHooksEveryMs = 60_000;

/** How often the terminal sees whether its critter has gone off for a chat, for the same reason. */
const lookForChatsEveryMs = 5000;

/** The running terminal: stopped to leave, and answered when one of its crew's agents asks. */
/** What the person at the terminal says to a crewmate's work under way. */
export type Steering = { readonly kind: "tell"; readonly text: string } | { readonly kind: "stop" };

/**
 * How steering went: left for the runner to hand over, or not, since a
 * message the agent hasn't heard yet still waits (`busy`), or the work is
 * over (`over`).
 */
export type Steered = "sent" | "busy" | "over";

export type TerminalSession = {
  readonly stop: () => Promise<void>;
  readonly answer: (critterId: string, answer: PermissionAnswer) => void;
  /**
   * Tells a crewmate's agent something, or stops its work, through the same
   * task writes the meadow uses, so its runner handles both alike wherever
   * they came from.
   */
  readonly steer: (critterId: string, steering: Steering) => Promise<Steered>;
};

const messageOf = (error: unknown): string => {
  return error instanceof Error ? error.message : String(error);
};

/**
 * Runs the terminal from start to finish: signs in (through the browser if no
 * session was kept), opens the person's crib, moves the checkout's crew in
 * the first time, queues any task it was given, and runs the crew, each with
 * its agent working through its tasks, until stopped. Each step goes to `onStep`.
 *
 * A crib is founded by the web app, which also builds its meadow, so someone
 * with none yet is sent there first. Someone in more than one crib says which
 * with `--crib`, unless the checkout's critter already lives in one.
 */
export const startTerminal = (
  services: TerminalServices,
  onStep: (step: TerminalStep) => void,
): TerminalSession => {
  const { accounts, db, webUrl, checkout } = services;
  const writes = createRunnerWrites(db);
  const tasks = createTaskWrites(db);
  const keepsakes = createKeepsakeStore(db);
  let stopped = false;
  let signIn: BrowserSignIn | null = null;
  let stopRunning: (() => Promise<void>) | null = null;
  let stopWorking: (() => Promise<void>) | null = null;
  let stopRefreshing: (() => void) | null = null;
  let stopChatting: (() => Promise<void>) | null = null;
  let stopPlugins: (() => void) | null = null;
  let answer: (critterId: string, answer: PermissionAnswer) => void = () => {};
  let steer: TerminalSession["steer"] = async () => "over";
  const fail = (error: unknown): void => {
    if (!stopped) {
      onStep({ kind: "failed", message: messageOf(error) });
    }
  };

  const signInThroughBrowser = async (): Promise<TerminalAccount> => {
    signIn = await services.startSignIn(webUrl);
    onStep({ kind: "signingIn", url: signIn.url });
    services.openInBrowser(signIn.url);

    return accounts.signInWithGoogle(await signIn.idToken);
  };

  const run = async (): Promise<void> => {
    onStep({ kind: "starting" });
    const account = (await accounts.restore()) ?? (await signInThroughBrowser());
    const choice = stopped
      ? null
      : await chooseCrib(db, account.uid, { named: services.crib, home: checkout.home });

    if (stopped || choice === null) {
      return;
    }

    if (choice.kind === "none") {
      onStep({ kind: "noCrib", webUrl });
      return;
    }

    if (choice.kind !== "chosen") {
      onStep({ kind: "whichCrib", choice });
      return;
    }

    const { cribId } = choice.crib;

    const crew = crewOf(checkout, services.crew?.size ?? 1);
    const runner = terminalRunner(account, checkout.home, crew.length);
    let latest: RunningCrib | null = null;
    const movingIn = new Set<string>();
    let toQueue = services.queue;
    const works = new Map(crew.map(({ id }) => [id, idleWork(services.agent)]));
    const show = (): void => {
      if (latest !== null && !stopped) {
        onStep({
          kind: "running",
          account,
          checkout,
          crib: latest,
          runnerId: runner.id,
          crew: crew.map(({ id }) => ({
            critterId: id,
            work: works.get(id) ?? idleWork(services.agent),
          })),
        });
      }
    };
    let plugins: readonly StoredPlugin[] = [];

    // A plugin that can't be read leaves the agents with the crib's own tools.
    stopPlugins = createPluginStore(db).watch(
      cribId,
      (added) => (plugins = added),
      () => (plugins = []),
    );

    const toldToSignIn = new Set<string>();
    const atWork = crew.map((crewmate) =>
      startCrewmate({
        cribId,
        uid: account.uid,
        runner,
        crewmate,
        checkout: checkout.path,
        workplace: services.crew?.workplace,
        checkoutPlace: services.checkoutPlace,
        undo: services.undo,
        merge: services.merge,
        agent: services.agent,
        runAgent: services.runAgent,
        turns: services.turns,
        hostCribTools: services.hostCribTools,
        plugins: () => plugins,
        signIntoPlugins: services.signIntoPlugins,
        signInNote: (name) =>
          `${name} needs you to sign in before agents can use it: run cribbit plugins sign-in "${name}".`,
        toldToSignIn,
        writes,
        tasks,
        keepsakes,
        onWork: (work) => {
          works.set(crewmate.id, work);
          show();
        },
      }),
    );
    const [own] = atWork;

    const refresher = services.refresh
      ? startHookRefresher({
          cribId,
          critterId: checkout.home,
          uid: account.uid,
          runnerId: runner.id,
          watch: createFurnishingsStore(db).watch,
          watchBoards: createBoardStore(db).watch,
          watchSheets: createSheetStore(db).watch,
          queue: tasks.queue,
          newId: randomUUID,
          now: Date.now,
          lookEveryMs: lookForHooksEveryMs,
          onError: fail,
        })
      : null;

    const chatter = startChatter({
      cribId,
      critterId: checkout.home,
      uid: account.uid,
      runnerId: runner.id,
      launch: services.agent.kind === "chosen" ? services.agent.launch : null,
      runAgent: services.runAgent,
      cwd: async () => services.chatFolder,
      chats: createChatStore(db),
      willChat: () => services.chats,
      now: Date.now,
      lookEveryMs: lookForChatsEveryMs,
      onNote: own.note,
    });

    answer = (critterId, given) =>
      atWork[crew.findIndex(({ id }) => id === critterId)]?.answer(given);
    steer = async (critterId, steering) => {
      const task = works.get(critterId)?.task ?? null;

      if (task === null) {
        return "over";
      }

      if (steering.kind === "stop") {
        await tasks.askToStop(cribId, task.id, account.uid);
        return "sent";
      }

      const left = await tasks.tell(cribId, task.id, { text: steering.text, uid: account.uid });

      return left ? "sent" : "busy";
    };
    stopChatting = chatter.stop;
    stopWorking = async () => {
      await Promise.all(atWork.map((crewmate) => crewmate.stop()));
    };
    stopRefreshing = refresher?.stop ?? null;
    stopRunning = runCrib(db, writes, cribId, runner, {
      onCrib: (crib) => {
        const away = crew.filter(({ id }) => !crib.critters.some((critter) => critter.id === id));

        latest = crib;

        for (const crewmate of away.filter(({ id }) => !movingIn.has(id))) {
          movingIn.add(crewmate.id);
          moveIn(db, cribId, crewmate, crib.clock).catch(fail);
        }

        if (away.length === 0 && toQueue !== undefined) {
          const title = toQueue;
          const { id: critterId } = leastBusy(crib, crew);

          toQueue = undefined;
          tasks
            .queue(cribId, {
              id: randomUUID(),
              critterId,
              title,
              order: nextOrder(crib, critterId),
              createdBy: account.uid,
            })
            .catch(fail);
        }

        show();
        atWork.forEach((crewmate) => crewmate.look(crib));
        refresher?.look(crib);
        chatter.look(crib);
      },
      onError: fail,
    });
  };

  run().catch(fail);

  return {
    answer: (critterId, given) => answer(critterId, given),
    steer: (critterId, steering) => steer(critterId, steering),
    stop: async () => {
      stopped = true;
      signIn?.close();
      stopRefreshing?.();
      stopPlugins?.();
      await stopChatting?.();
      await stopWorking?.();
      await stopRunning?.();
    },
  };
};
