import type { McpServer } from "@agentclientprotocol/sdk";
import type { Firestore } from "firebase/firestore";
import { randomUUID } from "node:crypto";

import { nextOrder, type RunningCrib } from "@cribbit/crib";
import {
  type AgentChoice,
  type AgentOutcome,
  type AgentTask,
  createTaskRunner,
  idleWork,
  type PermissionAnswer,
  pluginServers,
  type WorkState,
} from "@cribbit/crib/agents";
import {
  createBoardStore,
  createChatStore,
  createFurnishingsStore,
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
import { startChatter } from "./crib/chatter";
import { chooseCrib, type CribChoice } from "./crib/chooseCrib";
import { startHookRefresher } from "./crib/hookRefresher";
import { terminalRunner } from "./crib/terminalRunner";
import type { Checkout } from "./home/checkout";
import type { SignedIn } from "./plugins/pluginSignIns";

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
      readonly work: WorkState;
    }
  | { readonly kind: "failed"; readonly message: string };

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
  /** Hosts the crib's tools here for the critter's agent, as `HostCribTools` says. */
  readonly hostCribTools: HostCribTools;
  /**
   * The crib's plugins with this computer's sign-ins to them, and those
   * left out until someone signs in. Leave it out to hand them on as they are.
   */
  readonly signIntoPlugins?: (servers: readonly McpServer[]) => Promise<SignedIn>;
  /** A task to add to the critter's queue once the terminal is in the crib. */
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

/** The running terminal: stopped to leave, and answered when its agent asks. */
export type TerminalSession = {
  readonly stop: () => Promise<void>;
  readonly answer: (answer: PermissionAnswer) => void;
};

const messageOf = (error: unknown): string => {
  return error instanceof Error ? error.message : String(error);
};

/**
 * Runs the terminal from start to finish: signs in (through the browser if no
 * session was kept), opens the person's crib, moves the checkout's critter in
 * the first time, queues any task it was given, and runs the critter, with its
 * agent working through its tasks, until stopped. Each step goes to `onStep`.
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
  let stopped = false;
  let signIn: BrowserSignIn | null = null;
  let stopRunning: (() => Promise<void>) | null = null;
  let stopWorking: (() => Promise<void>) | null = null;
  let stopRefreshing: (() => void) | null = null;
  let stopChatting: (() => Promise<void>) | null = null;
  let stopPlugins: (() => void) | null = null;
  let stopTools: (() => Promise<void>) | null = null;
  let answer: (answer: PermissionAnswer) => void = () => {};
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

    const runner = terminalRunner(account, checkout.home);
    let latest: RunningCrib | null = null;
    let movingIn = false;
    let toQueue = services.queue;
    let latestWork: WorkState = idleWork(services.agent);
    const show = (work: WorkState): void => {
      if (latest !== null && !stopped) {
        onStep({ kind: "running", account, checkout, crib: latest, runnerId: runner.id, work });
      }
    };
    // Each piece the agent works at through them sends its critter there.
    const hosting = services.hostCribTools(
      { cribId, critterId: checkout.home, uid: account.uid },
      (furnitureId) => taskRunner.visit(furnitureId),
    );
    // Tools that couldn't be hosted leave the agent with its plugins, and say so once.
    const cribTools = hosting.then(
      ({ servers }) => servers,
      (error: unknown) => {
        taskRunner.note(`The crib's tools couldn't start: ${messageOf(error)}`);
        return [];
      },
    );
    let plugins: readonly StoredPlugin[] = [];
    // Each plugin needing a sign-in is said once, not before every task.
    const toldToSignIn = new Set<string>();

    // A plugin that can't be read leaves the agent with the crib's own tools.
    stopPlugins = createPluginStore(db).watch(
      cribId,
      (added) => (plugins = added),
      () => (plugins = []),
    );

    const taskRunner = createTaskRunner({
      cribId,
      critterId: checkout.home,
      runner,
      cwd: checkout.path,
      agent: services.agent,
      mcpServers: async () => {
        const own = await cribTools;
        const servers = pluginServers(plugins, own);
        const signedIn = (await services.signIntoPlugins?.(servers)) ?? {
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
      runAgent: services.runAgent,
      writes,
      tasks,
      onWork: (work) => {
        latestWork = work;
        show(work);
      },
    });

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
      cwd: services.chatFolder,
      chats: createChatStore(db),
      willChat: services.chats,
      now: Date.now,
      lookEveryMs: lookForChatsEveryMs,
      onNote: taskRunner.note,
    });

    answer = taskRunner.answer;
    stopTools = () => hosting.then(({ stop }) => stop()).catch(() => {});
    stopChatting = chatter.stop;
    stopWorking = taskRunner.stop;
    stopRefreshing = refresher?.stop ?? null;
    stopRunning = runCrib(db, writes, cribId, runner, {
      onCrib: (crib) => {
        const movedIn = crib.critters.some(({ id }) => id === checkout.home);

        latest = crib;

        if (!movedIn && !movingIn) {
          movingIn = true;
          moveIn(db, cribId, checkout, crib.clock).catch(fail);
        }

        if (movedIn && toQueue !== undefined) {
          const title = toQueue;

          toQueue = undefined;
          tasks
            .queue(cribId, {
              id: randomUUID(),
              critterId: checkout.home,
              title,
              order: nextOrder(crib, checkout.home),
              createdBy: account.uid,
            })
            .catch(fail);
        }

        show(latestWork);
        taskRunner.look(crib);
        refresher?.look(crib);
        chatter.look(crib);
      },
      onError: fail,
    });
  };

  run().catch(fail);

  return {
    answer: (given) => answer(given),
    stop: async () => {
      stopped = true;
      signIn?.close();
      stopRefreshing?.();
      stopPlugins?.();
      await stopChatting?.();
      await stopWorking?.();
      await stopTools?.();
      await stopRunning?.();
    },
  };
};
