import type { McpServer } from "@agentclientprotocol/sdk";

import { type AgentActivity, type AgentStatus, limits, runnerSettings } from "@cribbit/models";

import type { RunnerWrites } from "../firestore/runnerWrites";
import type { TaskWrites } from "../firestore/taskWrites";
import { cutShortReport, promptFor, taskEnding } from "../runner/reviews";
import type { RunnerIdentity } from "../runner/runnerDuties";
import { nextTask, onBreak, statusChange, strandedTasks } from "../runner/taskQueue";
import type { QueuedTask, RunningCrib } from "../runningCrib";
import type { AgentOutcome, AgentTask, PermissionAnswer, PermissionQuestion } from "./agentTask";
import type { AgentChoice } from "./knownAgents";
import { paced } from "./paced";
import { createSteering, type Steering } from "./steering";
import type { Workplace, Workplaces } from "./workplace";
import { idleWork, type WorkState } from "./workState";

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
  readonly agent: AgentChoice;
  /**
   * Tools the agent gets for a task: the crib's own, and its plugins as they
   * stand when the task starts, so one added while the agent works is there
   * for its next. Signing in to the plugins can take a moment, so it may wait.
   */
  readonly mcpServers: () => readonly McpServer[] | Promise<readonly McpServer[]>;
  readonly runAgent: (launch: readonly string[], task: AgentTask) => Promise<AgentOutcome>;
  readonly writes: Pick<RunnerWrites, "setStatus" | "setActivity" | "setQuestion">;
  readonly tasks: Pick<TaskWrites, "setState" | "end" | "heard">;
  readonly onWork: (work: WorkState) => void;
};

export type TaskRunner = {
  /** Looks at the crib as it now stands, taking up the critter's next task if it can. */
  readonly look: (crib: RunningCrib) => void;
  /**
   * Sends the critter to the piece its agent is working at through the
   * crib's tools, such as the kanban board, while a task is under way. It
   * stays there while the agent thinks, and goes back to its own work with
   * the agent's next step.
   */
  readonly visit: (furnitureId: string) => void;
  /** Answers the question the agent is waiting on, here in the terminal. */
  readonly answer: (answer: PermissionAnswer) => void;
  /** Adds a line to what the person sees of the agent, for work done beside its tasks. */
  readonly note: (line: string) => void;
  /** Stops the task under way, and resolves once its last writes are made. */
  readonly stop: () => Promise<void>;
};

/** How many lines of what the agent did are kept on screen. */
const shownActivity = 6;

/**
 * How often a critter on a break is looked at again, to see if it's back.
 * A break ends as the clock runs on, which writes nothing, so nothing else
 * would wake the runner.
 */
const breakCheckMs = 2000;

/** What the agent is doing, and the piece it's doing it at through the crib's tools, if any. */
type Doing = { readonly activity: AgentActivity | null; readonly workingAt: string | null };

/** Doing nothing in particular anywhere, as every change of status leaves a critter. */
const nothingDoing: Doing = { activity: null, workingAt: null };

const sameDoing = (one: Doing, other: Doing): boolean =>
  one.activity === other.activity && one.workingAt === other.workingAt;

/** A write the rules refused was overtaken, as when the critter passed to another runner. */
const overtaken = (): void => {};

/** Where a task moves to: on with its work, or over, with what its agent said it did. */
type TaskStep =
  | { readonly state: "active" | "blocked" }
  | { readonly state: "done" | "failed"; readonly report: string };

const messageOf = (error: unknown): string => {
  return error instanceof Error ? error.message : String(error);
};

/**
 * Works through the checkout critter's tasks with its agent, one at a time,
 * for as long as this terminal runs the critter. Each task's state and the
 * critter's status move together, so everyone in the meadow sees the critter
 * working, asking or done as the agent goes.
 *
 * A task under way when the terminal loses the critter is stopped, since only
 * its runner may say what the critter is doing. Tasks some earlier run left
 * under way are marked failed rather than run again over half-made changes.
 *
 * Anyone in the meadow may tell the agent something as it works, which goes
 * to it in the same session, or stop the work, which ends the task as failed.
 *
 * Between tasks the critter may go off to see to a need it let run low while
 * it worked (`statusChange` starts the break as the task ends), and its next
 * task waits until it's back. So the runner waits for the crib to show the
 * finished task's status before it reaches for the next.
 */
export const createTaskRunner = (options: TaskRunnerOptions): TaskRunner => {
  const { cribId, critterId, runner, cwd, agent } = options;
  let latest: RunningCrib | null = null;
  let work: WorkState = idleWork(agent);
  let running: {
    readonly taskId: string;
    readonly controller: AbortController;
    readonly steering: Steering;
    readonly done: Promise<void>;
  } | null = null;
  // The question the agent waits on, and how to hand it the first answer, from wherever.
  let answering: {
    readonly id: string;
    readonly resolve: (answer: PermissionAnswer, inMeadow?: boolean) => void;
  } | null = null;
  let stopped = false;
  // A task has just ended, and the crib doesn't show the critter done with it yet.
  let settling = false;
  let breakCheck: ReturnType<typeof setTimeout> | null = null;
  // The critter's writes go one after another, so the last one made is the one that stands.
  let writing: Promise<void> = Promise.resolve();
  // Tasks this terminal has taken up or given up on, whatever the crib last said of them.
  const handled = new Set<string>();

  const show = (change: Partial<WorkState>): void => {
    work = { ...work, ...change };
    options.onWork(work);
  };
  const say = (line: string): void =>
    show({ activity: [...work.activity, line].slice(-shownActivity) });
  const write = (make: () => Promise<void> | undefined): void => {
    writing = writing.then(make).catch(overtaken);
  };
  // A task's end keeps what its agent said it did, and work done earns the
  // crib its acorns, as the person whose agent did it.
  const setState = (taskId: string, step: TaskStep): void =>
    write(() =>
      "report" in step
        ? options.tasks.end(cribId, taskId, { ...step, uid: runner.uid })
        : options.tasks.setState(cribId, taskId, step.state),
    );
  // The needs are worked out as the write is made, from the crib as it then stands.
  const setStatus = (status: AgentStatus): void =>
    write(() => {
      const change = latest === null ? null : statusChange(latest, critterId, status, Date.now());

      return change === null ? undefined : options.writes.setStatus(cribId, runner, change);
    });
  // What the agent is doing, and where, goes to the meadow no more often than the crib allows.
  let doing = nothingDoing;
  const doings = paced<Doing>(
    runnerSettings.activityEverySeconds * 1000,
    (next) =>
      write(() =>
        options.writes.setActivity(cribId, runner, critterId, next.activity, next.workingAt),
      ),
    sameDoing,
  );
  const offer = (next: Doing): void => {
    doing = next;
    doings.offer(next);
  };
  // A step of the agent's own takes the critter from the piece it was at; thinking keeps it there.
  const act = (activity: AgentActivity): void =>
    offer({ activity, workingAt: activity === "thinking" ? doing.workingAt : null });
  // A status change clears what the agent was doing, so the next step is news again.
  const move = (taskId: string, step: TaskStep, status: AgentStatus): void => {
    doings.reset();
    doing = nothingDoing;
    setState(taskId, step);
    setStatus(status);
  };

  // Asked in the crib too, so anyone in the meadow can answer as well as the
  // person here; the status goes first, since every status clears the question.
  const ask = async (
    taskId: string,
    signal: AbortSignal,
    question: PermissionQuestion,
  ): Promise<PermissionAnswer> => {
    const id = crypto.randomUUID();
    const action = question.action.slice(0, limits.action);

    move(taskId, { state: "blocked" }, "blocked");
    write(() =>
      options.writes.setQuestion(cribId, runner, critterId, {
        id,
        action,
        detail: question.detail?.slice(0, limits.detail) ?? null,
        canOnce: question.canOnce,
        canAlways: question.canAlways,
        answer: null,
      }),
    );
    show({ question });

    let inMeadow = false;
    // `null` for a task stopped while it asked, which nobody answered.
    const answer = await new Promise<PermissionAnswer | null>((resolve) => {
      answering = {
        id,
        resolve: (given, fromMeadow = false) => {
          inMeadow ||= fromMeadow;
          resolve(given);
        },
      };
      signal.addEventListener("abort", () => resolve(null), { once: true });
    });

    answering = null;
    show({ question: null });
    say(
      answer === null
        ? `Stopped while asking: ${question.action}`
        : `${answer === "no" ? "Not allowed" : "Allowed"}${inMeadow ? " in the meadow" : ""}: ${question.action}`,
    );

    if (!signal.aborted) {
      move(taskId, { state: "active" }, "working");
    }

    // The agent goes unanswered once the task stops, so what this says goes unused.
    return answer ?? "no";
  };

  const take = async (
    task: QueuedTask,
    launch: readonly string[],
    signal: AbortSignal,
    steering: Steering,
  ): Promise<void> => {
    handled.add(task.id);
    show({ task: { id: task.id, title: task.title }, question: null });
    say(`Started: ${task.title}`);
    move(task.id, { state: "active" }, "working");

    const prompt = promptFor(task, latest ?? { tasks: [], critters: [] });
    const start = (mcpServers: readonly McpServer[], place: Workplace | null) =>
      options.runAgent(launch, {
        prompt: place === null || place.brief === "" ? prompt : `${place.brief}\n\n${prompt}`,
        cwd: place?.cwd ?? cwd,
        mcpServers,
        signal,
        ask: (question) => ask(task.id, signal, question),
        report: say,
        act,
        messages: steering.inbox,
      });
    // The agent starts at once when the tools are to hand and it works in
    // the checkout, waiting only on a sign-in to refresh or a place to work.
    const servers = options.mcpServers();
    const place = options.workplace?.(task) ?? null;
    const outcome = await (
      servers instanceof Promise || place !== null
        ? Promise.all([servers, place]).then(([given, at]) => start(given, at))
        : start(servers, null)
    ).catch((error: unknown): AgentOutcome => ({ ok: false, summary: messageOf(error) }));
    // A place that couldn't be made already failed the task, and leaves nothing behind.
    const left =
      place === null
        ? null
        : await place.then(
            (at) =>
              at
                .leave()
                .catch((error: unknown) => `Its workplace wasn't tidied away: ${messageOf(error)}`),
            (): null => null,
          );
    const ending = taskEnding(task.title, outcome, steering.stopped(), left);

    settling = true;
    move(task.id, { state: ending.state, report: ending.report }, "complete");
    say(ending.line);

    if (left !== null) {
      say(left);
    }
    show({ task: null, question: null });
  };

  /** Whether the critter is away on a break, looking again shortly if it is. */
  const isAway = (crib: RunningCrib): boolean => {
    const need = onBreak(crib, critterId, Date.now());

    if (need !== work.onBreak) {
      show({ onBreak: need });
    }

    if (need !== null && breakCheck === null) {
      breakCheck = setTimeout(() => {
        breakCheck = null;

        if (latest !== null) {
          look(latest);
        }
      }, breakCheckMs);
    }

    return need !== null;
  };

  const look = (crib: RunningCrib): void => {
    latest = crib;

    const critter = crib.critters.find(({ id }) => id === critterId);

    if (critter?.runner !== runner.id) {
      running?.controller.abort();
      return;
    }

    // Someone answered in the meadow: only this question's answer counts.
    if (critter.question?.answer != null && critter.question.id === answering?.id) {
      answering.resolve(critter.question.answer, true);
    }

    running?.steering.look(crib.tasks.find(({ id }) => id === running?.taskId));

    if (stopped || running !== null || agent.kind !== "chosen") {
      return;
    }

    settling = settling && critter.status !== "complete";

    if (settling || isAway(crib)) {
      return;
    }

    const unhandled = { ...crib, tasks: crib.tasks.filter(({ id }) => !handled.has(id)) };

    for (const stranded of strandedTasks(unhandled, critterId, null)) {
      handled.add(stranded.id);
      setState(stranded.id, { state: "failed", report: cutShortReport });
      say(`Failed: ${stranded.title} (cut short last time)`);
    }

    const next = nextTask(unhandled, critterId);

    if (next !== null) {
      const controller = new AbortController();
      const steering = createSteering({
        heard: (message) => {
          say(`Told: ${message.text}`);
          write(() => options.tasks.heard(cribId, next.id, message.id));
        },
        stop: () => controller.abort(),
      });
      const done = take(next, agent.launch, controller.signal, steering).finally(() => {
        running = null;

        if (latest !== null) {
          look(latest);
        }
      });

      running = { taskId: next.id, controller, steering, done };
    }
  };

  return {
    look,
    visit: (furnitureId) => {
      if (running !== null && !stopped) {
        offer({ ...doing, workingAt: furnitureId });
      }
    },
    answer: (answer) => answering?.resolve(answer),
    note: say,
    stop: async () => {
      stopped = true;
      doings.reset();

      if (breakCheck !== null) {
        clearTimeout(breakCheck);
      }

      running?.controller.abort();
      await running?.done;
      await writing;
    },
  };
};
