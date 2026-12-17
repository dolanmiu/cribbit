import type { McpServer } from "@agentclientprotocol/sdk";

import {
  type AgentActivity,
  type AgentStatus,
  limits,
  runnerSettings,
  type TaskSpend,
} from "@cribbit/models";

import { cutShortReport, durationOf, firstTryOf, promptFor, taskEnding } from "../runner/reviews";
import { spendWords } from "../runner/spend";
import { nextTask, onBreak, statusChange, strandedTasks } from "../runner/taskQueue";
import type { QueuedTask, RunningCrib } from "../runningCrib";
import type { PermissionAnswer, PermissionQuestion } from "./agentTask";
import { keepTurns } from "./agentTurns";
import { paced } from "./paced";
import { quietLines, watchForQuiet, watchingAll } from "./quietWatch";
import { createSteering, type Steering } from "./steering";
import type { TaskRunner, TaskRunnerOptions } from "./taskRunnerOptions";
import { createTimeLimit, type TimeLimit } from "./timeLimit";
import { workIn, type Workplace } from "./workplace";
import { idleWork, type WorkState } from "./workState";

export type { TaskRunner, TaskRunnerOptions } from "./taskRunnerOptions";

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
  | {
      readonly state: "done" | "failed";
      readonly report: string;
      readonly spent: TaskSpend | null;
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
 * So does running past the crib's time limit for a task.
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
    readonly limit: TimeLimit;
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
  // The next task waits for this computer's turn to run an agent, and stays queued meanwhile.
  const turns = keepTurns(
    options.turns,
    (atOnce) => say(`Waiting its turn: this computer runs ${atOnce} agents at once at most.`),
    () => {
      if (latest !== null && !stopped) {
        look(latest);
      }
    },
  );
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

  // An agent quiet for long enough may be stuck, which the household should know.
  const quietActions = quietLines(
    say,
    (sinceMs) => write(() => options.writes.setQuiet(cribId, runner, critterId, sinceMs)),
    durationOf(runnerSettings.quietAfterSeconds / 60),
  );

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
    limit: TimeLimit,
  ): Promise<void> => {
    handled.add(task.id);
    show({ task: { id: task.id, title: task.title }, question: null });
    say(`Started: ${task.title}`);
    move(task.id, { state: "active" }, "working");

    const prompt = promptFor(task, latest ?? { tasks: [], critters: [] });
    const startedMs = Date.now();
    // Neither the time limit nor the quiet watch counts time waiting on someone's
    // answer, and both end with the agent's work, before its place is tidied away.
    const quiet = watchForQuiet(quietActions, runnerSettings.quietAfterSeconds * 1000);
    const watches = watchingAll(limit, quiet);
    const start = (mcpServers: readonly McpServer[], place: Workplace | null) =>
      options
        .runAgent(launch, {
          prompt: place === null || place.brief === "" ? prompt : `${place.brief}\n\n${prompt}`,
          cwd: place?.cwd ?? cwd,
          mcpServers,
          signal,
          ask: (question) => {
            quiet.heard();
            watches.pause();
            return ask(task.id, signal, question).finally(watches.resume);
          },
          report: say,
          act,
          heard: quiet.heard,
          messages: steering.inbox,
        })
        .finally(watches.end);
    const { outcome, left } = await workIn(
      options.workplace?.(firstTryOf(task, latest ?? { tasks: [] })) ?? null,
      options.mcpServers(),
      start,
    );

    watches.end();
    const cutShort = steering.stopped() ? ({ by: "person" } as const) : limit.ranOut();
    const ending = taskEnding(task.title, outcome, cutShort, left);
    // Time is counted for every task; tokens and cost only where its agent said.
    const spent: TaskSpend = {
      seconds: Math.max(0, Math.round((Date.now() - startedMs) / 1000)),
      tokens: outcome.spent?.tokens ?? null,
      cost: outcome.spent?.cost ?? null,
    };

    settling = true;
    move(task.id, { state: ending.state, report: ending.report, spent }, "complete");
    say(ending.line);

    if (left !== null) {
      say(left);
    }

    say(`It took ${spendWords(spent)}.`);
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
      turns.drop();
      return;
    }

    // Someone answered in the meadow: only this question's answer counts.
    if (critter.question?.answer != null && critter.question.id === answering?.id) {
      answering.resolve(critter.question.answer, true);
    }

    running?.steering.look(crib.tasks.find(({ id }) => id === running?.taskId));
    running?.limit.look(crib.taskLimitMinutes);

    if (stopped || running !== null || agent.kind !== "chosen") {
      return;
    }

    settling = settling && critter.status !== "complete";

    if (settling || isAway(crib)) {
      turns.drop();
      return;
    }

    const unhandled = { ...crib, tasks: crib.tasks.filter(({ id }) => !handled.has(id)) };

    for (const stranded of strandedTasks(unhandled, critterId, null)) {
      handled.add(stranded.id);
      setState(stranded.id, { state: "failed", report: cutShortReport, spent: null });
      say(`Failed: ${stranded.title} (cut short last time)`);
    }

    const next = nextTask(unhandled, critterId);

    if (next === null) {
      turns.drop();
      return;
    }

    if (turns.ready()) {
      const giveBack = turns.use();
      const controller = new AbortController();
      const steering = createSteering({
        heard: (message) => {
          say(`Told: ${message.text}`);
          write(() => options.tasks.heard(cribId, next.id, message.id));
        },
        stop: () => controller.abort(),
      });
      const limit = createTimeLimit(() => controller.abort());
      limit.look(crib.taskLimitMinutes);
      const done = take(next, agent.launch, controller.signal, steering, limit).finally(() => {
        giveBack();
        running = null;

        if (latest !== null) {
          look(latest);
        }
      });

      running = { taskId: next.id, controller, steering, limit, done };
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
      turns.drop();

      if (breakCheck !== null) {
        clearTimeout(breakCheck);
      }

      running?.controller.abort();
      await running?.done;
      await writing;
    },
  };
};
