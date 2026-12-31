import { useEffect, useRef } from "react";

import {
  type CheckoutCritter,
  createDutyPerformer,
  crewOf,
  type RunnerIdentity,
} from "@punktown/crib";
import {
  type AgentChoice,
  checkoutPlaceOf,
  checkpointsIn,
  createHookAsker,
  mergeIn,
  startCrewmate,
  undoIn,
  type Workplaces,
  type WorkState,
  worktreesOf,
} from "@punktown/crib/agents";
import type { KeyRing } from "@punktown/crib/keys";
import { runnerSettings } from "@punktown/models";

import type { Account } from "../account/account";
import type { CribSnapshot } from "../crib/cribSnapshot";
import type { CribStore } from "../crib/cribStore";
import type { BeyondTasks } from "./rememberedCheckouts";
import type { ThisComputer } from "./thisComputer";

/** A checkout on this computer, and the critter that lives in it. */
export type HereCheckout = CheckoutCritter & {
  /** Its top folder, kept on this computer and never in the crib. */
  readonly path: string;
  /** How many critters it houses, its own first, each an agent at work at once. */
  readonly crew: number;
};

export type CheckoutRunnerOptions = {
  readonly cribs: CribStore;
  readonly crib: CribSnapshot;
  readonly account: Account;
  readonly checkout: HereCheckout;
  readonly agent: AgentChoice;
  readonly runAgent: ThisComputer["runAgent"];
  readonly hostCribTools: ThisComputer["hostCribTools"];
  readonly signIntoPlugins: ThisComputer["signIntoPlugins"];
  readonly relayPlugins: ThisComputer["relayPlugins"];
  readonly readPlugins: ThisComputer["readPlugins"];
  /** Git and the rest, to measure what each task did and keep worktrees for pull requests. */
  readonly machine: ThisComputer["machine"];
  readonly worktreesFolder: ThisComputer["worktreesFolder"];
  /** The empty folder an agent talks from, with nothing in reach. */
  readonly chatFolder: ThisComputer["chatFolder"];
  /** This computer's turns to run an agent, which each task waits for. */
  readonly turns?: ThisComputer["turns"];
  /** This computer's record of what its agents cost, which each call is written down in. */
  readonly spending?: ThisComputer["spending"];
  /** This computer's API keys, each used while it has some of its quota left. */
  readonly keys?: KeyRing;
  /** Whether the agent chats on the bench and asks for refreshes, changed without a restart. */
  readonly beyondTasks: BeyondTasks;
  /** Hears what each of the checkout's crew's agents is up to, by critter, for the Crib page to show. */
  readonly onWork: (critterId: string, work: WorkState) => void;
};

/**
 * A write the rules refused was overtaken by another runner, or by this one
 * going quiet. The next look at the crib works out afresh what is needed.
 */
const overtaken = (): void => {};

const messageOf = (error: unknown): string => {
  return error instanceof Error ? error.message : String(error);
};

/**
 * Makes the desktop app the runner for a checkout's crew, as a terminal in the
 * checkout would be: a `desktop` runner offering only the checkout's home, with
 * room for its whole crew (`crewOf`, its own critter first). It moves each
 * critter in the first time, takes it when the sharing-out gives it this
 * computer, and works through its tasks with `agent` (`startCrewmate`, as the
 * terminal does): in the checkout for its own critter, and in a worktree of
 * each task's own for the rest of the crew, beside the terminal's. Each works
 * through the same task runner the terminal uses, with the crib's tools
 * hosted here as the terminal hosts them, and each task measured with git as
 * the terminal measures it, so its report says what git shows it did. With no
 * terminal to answer in, the agent's questions are answered in the meadow.
 * Work asking for a pull request is done in a worktree of its own too, and
 * opened as one with `gh`, left as the task's keepsake. As the terminal's
 * do, its critters decide what to do with their own time and chat with their
 * neighbours, and the checkout's own asks for the hooks it wired, and the
 * boards and notes it copies, to be looked up again when they come due.
 *
 * Stopping lets the task under way make its last writes while the runner
 * still holds the critter, and only then takes the runner out, freeing the
 * critter at once for its terminal or the next time the app runs it.
 */
export const useCheckoutRunner = ({
  cribs,
  crib,
  account,
  checkout,
  agent,
  runAgent,
  hostCribTools,
  signIntoPlugins,
  relayPlugins,
  readPlugins,
  machine,
  worktreesFolder,
  chatFolder,
  turns,
  spending,
  keys,
  beyondTasks,
  onWork,
}: CheckoutRunnerOptions): void => {
  const latest = useRef(crib);
  const look = useRef<((crib: CribSnapshot) => void) | null>(null);
  const report = useRef(onWork);
  const beyond = useRef(beyondTasks);
  const { cribId } = crib;
  const { uid, displayName } = account;

  useEffect(() => {
    report.current = onWork;
  }, [onWork]);

  useEffect(() => {
    beyond.current = beyondTasks;
  }, [beyondTasks]);

  // Each change to the crib is a fresh look, for the runner's duties and its agent's work.
  useEffect(() => {
    latest.current = crib;
    look.current?.(crib);
  }, [crib]);

  useEffect(() => {
    const crew = crewOf(checkout, checkout.crew);
    const runner: RunnerIdentity = {
      id: crypto.randomUUID(),
      uid,
      displayName,
      kind: "desktop",
      home: checkout.home,
      capacity: crew.length,
    };
    const performDuties = createDutyPerformer(cribs, cribId, runner);
    // Work apart from the checkout is done in worktrees, where the terminal keeps its own.
    const worktrees = worktreesFolder(checkout.home).then((folder) =>
      worktreesOf(checkout.path, folder, machine),
    );
    // Without a folder for them, a task to be done apart fails, saying why.
    worktrees.catch(overtaken);
    const apart: Workplaces = async (task) => (await worktrees)(task);
    // The crew says what each plugin needs once between them.
    const told = new Set<string>();
    const atWork = crew.map((crewmate) =>
      startCrewmate({
        cribId,
        uid,
        runner,
        crewmate,
        checkout: checkout.path,
        workplace: apart,
        // Checkpoints around each task in the checkout itself, so it can be taken back.
        checkoutPlace: checkoutPlaceOf(
          checkout.path,
          machine.git,
          checkpointsIn(checkout.path, machine),
        ),
        undo: undoIn(checkout.path, machine),
        merge: mergeIn(checkout.path, machine),
        briefs: cribs.briefs,
        emptyFolder: chatFolder,
        consults: cribs.consults,
        hires: cribs.hires,
        memories: cribs.memories,
        schedules: cribs.schedules,
        ownTime: {
          freeWills: cribs.freeWills,
          chats: cribs.chats,
          willChat: () => beyond.current.chats,
          send: (critterId, furnitureId, errand) =>
            cribs.sendCritter(cribId, uid, critterId, furnitureId, errand),
          writes: cribs,
        },
        agent,
        runAgent,
        turns,
        spending,
        keys,
        hostCribTools,
        plugins: () => latest.current.plugins,
        signIntoPlugins,
        relayPlugins,
        readPlugins,
        viewKeeping: { views: cribs.views, setHook: cribs.setHook, queue: cribs.queue },
        home: () => latest.current.home,
        signInNote: (name) =>
          `${name} needs you to sign in before agents can use it: run punktown plugins sign-in "${name}" in a terminal on this computer.`,
        told,
        writes: cribs,
        tasks: cribs,
        keepsakes: cribs.keepsakes,
        onWork: (state) => report.current(crewmate.id, state),
      }),
    );
    const [own] = atWork;
    const { home } = checkout;
    const askForRefreshes = createHookAsker({
      cribId,
      critterId: home,
      uid,
      runnerId: runner.id,
      queue: (...args) => cribs.queue(...args),
      newId: () => crypto.randomUUID(),
      now: Date.now,
      onError: (error) => own.note(`Couldn't ask for a refresh: ${messageOf(error)}`),
    });
    const refresh = (now: CribSnapshot): void => {
      if (beyond.current.refresh) {
        askForRefreshes({
          crib: now,
          furnishings: { furniture: now.furniture, hooks: now.hooks },
          boards: now.boards,
          sheets: now.sheets,
        });
      }
    };
    // The folder stays on this computer; the crib only ever hears of the critters.
    const movingIn = new Set<string>();

    look.current = (now) => {
      crew.forEach(({ id, name, species }, index) => {
        if (!movingIn.has(id) && !now.critters.some((critter) => critter.id === id)) {
          movingIn.add(id);
          cribs
            .moveIn(cribId, { id, home, name, species }, now.clock)
            .catch((error: unknown) =>
              atWork[index]?.note(`Couldn't move in: ${messageOf(error)}`),
            );
        }
      });

      performDuties(now, Date.now());
      atWork.forEach((crewmate) => crewmate.look(now));
      refresh(now);
    };
    look.current(latest.current);

    // Time passing is a change no listener hears, such as another runner going quiet.
    const timer = window.setInterval(() => {
      performDuties(latest.current, Date.now());
      refresh(latest.current);
    }, runnerSettings.dutyTickSeconds * 1000);

    return () => {
      look.current = null;
      window.clearInterval(timer);
      void Promise.all(atWork.map((crewmate) => crewmate.stop())).finally(() => {
        cribs.stopRunner(cribId, runner.id).catch(overtaken);
      });
    };
  }, [
    cribs,
    cribId,
    uid,
    displayName,
    checkout,
    agent,
    runAgent,
    hostCribTools,
    signIntoPlugins,
    relayPlugins,
    readPlugins,
    machine,
    worktreesFolder,
    chatFolder,
    turns,
    spending,
    keys,
  ]);
};
