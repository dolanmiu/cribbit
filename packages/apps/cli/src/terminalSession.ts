import { randomUUID } from "node:crypto";

import { crewOf, leastBusy, nextOrder, type RunningCrib } from "@punktown/crib";
import {
  idleWork,
  type PermissionAnswer,
  startCrewmate,
  type WorkState,
} from "@punktown/crib/agents";
import {
  createBoardStore,
  createBriefStore,
  createChatStore,
  createConsultStore,
  createFreeWillStore,
  createFurnishingsStore,
  createHireStore,
  createKeepsakeStore,
  createMemoryStore,
  createPluginStore,
  createRunnerWrites,
  createScheduleStore,
  createSheetStore,
  createTaskWrites,
  createViewStore,
  moveIn,
  runCrib,
  sendCritter,
  type StoredPlugin,
  watchPlan,
} from "@punktown/crib/firestore";
import { bareHome, type HomePlan } from "@punktown/crib/ground";

import type { BrowserSignIn } from "./account/browserSignIn";
import type { TerminalAccount } from "./account/terminalAccounts";
import { chooseCrib, type CribChoice } from "./crib/chooseCrib";
import { startHookRefresher } from "./crib/hookRefresher";
import { terminalRunner } from "./crib/terminalRunner";
import type { Checkout } from "./home/checkout";
import type { TerminalServices } from "./terminalServices";

/** How far the terminal has got, which is all its screen shows. */
export type TerminalStep =
  | { readonly kind: "starting" }
  | { readonly kind: "signingIn"; readonly url: string }
  | { readonly kind: "noCrib"; readonly webUrl: string }
  /** They're in more than one crib and nothing said which, or `--town` named none of them. */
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

/** How often the terminal sees whether a wired-up hook is due, since time passing writes nothing. */
const lookForHooksEveryMs = 60_000;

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
 * with `--town`, unless the checkout's critter already lives in one.
 */
export const startTerminal = (
  services: TerminalServices,
  onStep: (step: TerminalStep) => void,
): TerminalSession => {
  const { accounts, db, webUrl, checkout } = services;
  const writes = createRunnerWrites(db);
  const tasks = createTaskWrites(db);
  const keepsakes = createKeepsakeStore(db);
  const briefs = createBriefStore(db);
  const consults = createConsultStore(db);
  const hires = createHireStore(db);
  const sheets = createSheetStore(db);
  const schedules = createScheduleStore(db);
  const freeWills = createFreeWillStore(db);
  const chats = createChatStore(db);
  let stopped = false;
  let signIn: BrowserSignIn | null = null;
  let stopRunning: (() => Promise<void>) | null = null;
  let stopWorking: (() => Promise<void>) | null = null;
  let stopRefreshing: (() => void) | null = null;
  let stopPlugins: (() => void) | null = null;
  let stopPlan: (() => void) | null = null;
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

    let home: HomePlan = bareHome;

    // Critters walk round the walls the household builds; without them, they walk as if in the open.
    stopPlan = watchPlan(
      db,
      cribId,
      (built) => (home = built),
      () => (home = bareHome),
    );

    const told = new Set<string>();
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
        briefs,
        emptyFolder: async () => services.chatFolder,
        consults,
        hires,
        memories: createMemoryStore(db),
        schedules,
        ownTime: {
          freeWills,
          chats,
          willChat: () => services.chats,
          send: (critterId, furnitureId, errand) =>
            sendCritter(db, cribId, critterId, furnitureId, errand, account.uid),
          writes,
        },
        agent: services.agent,
        runAgent: services.runAgent,
        turns: services.turns,
        spending: services.spending,
        keys: services.keys,
        hostCribTools: services.hostCribTools,
        plugins: () => plugins,
        signIntoPlugins: services.signIntoPlugins,
        relayPlugins: services.relayPlugins,
        readPlugins: services.readPlugins,
        viewKeeping: {
          views: createViewStore(db),
          setHook: createFurnishingsStore(db).setHook,
          queue: tasks.queue,
        },
        home: () => home,
        signInNote: (name) =>
          `${name} needs you to sign in before agents can use it: run punktown plugins sign-in "${name}".`,
        told,
        writes,
        tasks,
        keepsakes,
        onWork: (work) => {
          works.set(crewmate.id, work);
          show();
        },
      }),
    );

    const refresher = services.refresh
      ? startHookRefresher({
          cribId,
          critterId: checkout.home,
          uid: account.uid,
          runnerId: runner.id,
          watch: createFurnishingsStore(db).watch,
          watchBoards: createBoardStore(db).watch,
          watchSheets: sheets.watch,
          queue: tasks.queue,
          newId: randomUUID,
          now: Date.now,
          lookEveryMs: lookForHooksEveryMs,
          onError: fail,
        })
      : null;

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
      stopPlan?.();
      await stopWorking?.();
      await stopRunning?.();
    },
  };
};
