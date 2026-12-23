import { finishedTaskStates, limits, type SpendCost, type TaskState } from "@cribbit/models";

import type { AgentTask } from "../agents/agentTask";
import type { QueuedTask, RunningCrib } from "../runningCrib";
import { nextOrder } from "./taskQueue";

const isFinished = (state: TaskState): boolean =>
  (finishedTaskStates as readonly TaskState[]).includes(state);

/**
 * Whether finished work waits for someone to look it over: its agent said
 * what it did as it finished, and nobody has reviewed it yet. Work no agent
 * did, such as the sample household's, has nothing to read, so it never asks,
 * and nor does work someone stopped, since whoever stopped it has decided.
 */
export const awaitsReview = (task: QueuedTask): boolean => {
  return (
    isFinished(task.state) && task.report !== null && task.review === null && task.stop === null
  );
};

/**
 * A critter's finished work waiting to be looked over, the earliest finished
 * first, so work is looked at in the order it was done.
 */
export const workToReview = (tasks: readonly QueuedTask[], critterId: string): QueuedTask[] => {
  return tasks
    .filter((task) => task.critterId === critterId && awaitsReview(task))
    .sort((a, b) => a.updatedAtMs - b.updatedAtMs);
};

/**
 * Whether accepting `task` merges its pull request too, so whoever looks it
 * over knows before they decide: work done, not let go after it stopped
 * short, delivered as a pull request, in a crib that merges accepted work.
 */
export const mergesWhenAccepted = (
  crib: Pick<RunningCrib, "mergeOnAccept">,
  task: Pick<QueuedTask, "state" | "pullRequest">,
): boolean => crib.mergeOnAccept && task.state === "done" && task.pullRequest;

/**
 * Where work sent back goes in its critter's queue: ahead of everything still
 * waiting, so the critter takes it up next, while whoever sent it back still
 * has it in mind.
 */
export const firstOrder = (crib: RunningCrib, critterId: string): number => {
  const waiting = crib.tasks
    .filter((task) => task.critterId === critterId && task.state === "queued")
    .map(({ order }) => order);

  return waiting.length === 0 ? nextOrder(crib, critterId) : Math.min(...waiting) - 1;
};

/** `text`, cut to `length` characters with an ellipsis if it runs over. */
export const cutTo = (text: string, length: number): string => {
  return text.length <= length ? text : `${text.slice(0, length - 1).trimEnd()}…`;
};

/**
 * What a task's agent said it did, to keep on the task for whoever looks the
 * work over: everything it said after its last step when it finished, and
 * otherwise why it stopped. Each agent starts fresh, so this is also all a
 * follow-up's agent hears of the work before.
 */
export const reportOf = (outcome: {
  readonly ok: boolean;
  readonly summary: string;
  readonly said?: string;
}): string => {
  const said = outcome.ok ? (outcome.said ?? "") : "";

  return cutTo(said.length > 0 ? said : outcome.summary, limits.report);
};

/**
 * Why work ended before its agent finished: someone in the crib stopped it,
 * or it ran out of the time the crib's owner allows a task, in minutes.
 */
export type CutShort =
  | { readonly by: "person" }
  | { readonly by: "limit"; readonly minutes: number };

/** A limit in minutes as people say it: "30 minutes", "an hour", "2 hours". */
export const durationOf = (minutes: number): string => {
  if (minutes === 60) {
    return "an hour";
  }

  return minutes % 60 === 0
    ? `${minutes / 60} hours`
    : `${minutes} minute${minutes === 1 ? "" : "s"}`;
};

/**
 * What work cut short says of itself: why it stopped, then how far its agent
 * had got, as it last said, for whoever reads it later.
 */
export const stoppedReport = (
  said: string | undefined,
  cutShort: CutShort = { by: "person" },
): string => {
  const stopped =
    cutShort.by === "person"
      ? "Stopped before it finished, so its changes may be half made."
      : `Stopped after ${durationOf(cutShort.minutes)}, the longest this crib lets a task run, so its changes may be half made.`;

  return cutTo(
    said === undefined || said.length === 0 ? stopped : `${stopped} Its agent had said:\n\n${said}`,
    limits.report,
  );
};

/**
 * How a task ends, from how its agent's work went: its state, the report
 * kept on it, and the line its runner shows. Work cut short says why, unless
 * it finished first. Work left somewhere apart from the checkout says where
 * first, so whoever looks it over knows where to look.
 */
export const taskEnding = (
  title: string,
  outcome: { readonly ok: boolean; readonly summary: string; readonly said?: string },
  cutShort: CutShort | null,
  left: string | null,
): { readonly state: "done" | "failed"; readonly report: string; readonly line: string } => {
  const stoppedFirst = cutShort !== null && !outcome.ok;
  const report = stoppedFirst ? stoppedReport(outcome.said, cutShort) : reportOf(outcome);
  const line = !stoppedFirst
    ? `${outcome.ok ? "Done" : "Failed"}: ${outcome.summary}`
    : cutShort.by === "person"
      ? `Stopped: ${title}`
      : `Out of time after ${durationOf(cutShort.minutes)}: ${title}`;

  return {
    state: outcome.ok ? "done" : "failed",
    report: left === null ? report : cutTo(`${left}\n\n${report}`, limits.report),
    line,
  };
};

/** What a task its runner cut short says of itself, for whoever looks it over. */
export const cutShortReport =
  "Its agent was cut short before it finished, so its changes may be half made.";

/**
 * Who asked for work another critter's agent queued, for the agent taking it
 * up, so it knows the request came from an agent rather than a person.
 */
const askedBy = (task: QueuedTask, crib: Pick<RunningCrib, "critters">): string => {
  const asker = crib.critters.find(({ id }) => id === task.queuedBy)?.name ?? "Another critter";

  return `${asker}, another critter's agent in this Cribbit household, queued this task for you: ${task.title}`;
};

/**
 * The first try at the work `task` takes up again, back along `followUpOf`,
 * or `task` itself for new work. Each try at a crewmate's work is done where
 * the first was, on its branch, so work sent back or tried again carries on
 * from what the last try left rather than starting afresh beside it.
 */
export const firstTryOf = (task: QueuedTask, crib: Pick<RunningCrib, "tasks">): QueuedTask => {
  const back = (from: QueuedTask, seen: ReadonlySet<string>): QueuedTask => {
    const earlier = crib.tasks.find(({ id }) => id === from.followUpOf);

    return earlier === undefined || seen.has(earlier.id)
      ? from
      : back(earlier, new Set([...seen, earlier.id]));
  };

  return back(task, new Set([task.id]));
};

/** The agent a session belongs to, as a task keeps it: the command that started it. */
export const launchKey = (launch: readonly string[]): string =>
  launch.join(" ").slice(0, limits.launch);

/**
 * What the tries at some work that worked in `session`, back from `latest`,
 * cost between them, in the currency the first says, for another try that
 * picks it up to count only its own work. A try nobody measured adds nothing.
 */
const costSoFar = (
  latest: QueuedTask,
  session: string,
  tasks: readonly QueuedTask[],
): SpendCost | null => {
  const back = (from: QueuedTask | undefined, tries: QueuedTask[]): QueuedTask[] =>
    from === undefined || from.session?.id !== session || tries.includes(from)
      ? tries
      : back(
          tasks.find(({ id }) => id === from.followUpOf),
          [...tries, from],
        );
  const costs = back(latest, []).flatMap(({ spent }) => (spent?.cost == null ? [] : [spent.cost]));
  const currency = costs[0]?.currency;

  return currency === undefined
    ? null
    : {
        amount: costs
          .filter((cost) => cost.currency === currency)
          .reduce((sum, { amount }) => sum + amount, 0),
        currency,
      };
};

/**
 * The conversation another try at some work picks up: the one the earlier
 * try's agent had, where the same agent does this try, since a session means
 * nothing to another. The agent then needs telling only what's new: that its
 * work was sent back and what's left, or that it stopped before it finished.
 * Its runner only ever picks one up for a try someone asked for.
 */
export const pickUp = (
  task: QueuedTask,
  crib: Pick<RunningCrib, "tasks">,
  launch: readonly string[],
): AgentTask["resume"] => {
  const earlier = crib.tasks.find(({ id }) => id === task.followUpOf);
  const session = earlier?.session ?? null;

  if (earlier === undefined || session === null || session.agent !== launchKey(launch)) {
    return undefined;
  }

  return {
    sessionId: session.id,
    prompt: [
      ...(earlier.message === null
        ? []
        : [
            `Someone also told you this before you stopped, which you never heard: ${earlier.message.text}`,
          ]),
      earlier.state === "done"
        ? `Someone looked your work over and sent it back. What's left to do: ${task.title}`
        : "Your work stopped before it finished, so look at what you left first, since you may " +
          `have stopped partway through a change. Then carry on: ${task.title}`,
    ].join("\n\n"),
    spentBefore: costSoFar(earlier, session.id, crib.tasks),
  };
};

/** What a task that only looks into something tells its agent first. */
const lookingBrief =
  "This is a question to look into, not a change. Read and search all you need, but don't " +
  "edit any file or run anything that changes something: you won't be allowed to. File what " +
  "you found as a note with write_note, named after the question, where the crib has a " +
  "filing cabinet, then end with what you found in a few lines.";

/**
 * What every task tells its agent last. Each agent starts knowing nothing the
 * earlier ones learned, so it reads what its critter remembers, and keeps
 * what a later task would want to know (`registerMemoryTools`).
 */
const memoryBrief =
  "Before you start, read what you remember from earlier tasks with read_memory. Before you " +
  "end, if you learned something a later task would want to know, keep it with write_memory.";

/** What a task tells its agent where there's another critter it could ask. */
const askingBrief =
  "If another critter in the household would know something you need, list_critters says who " +
  "they are, and ask_critter asks one.";

/** The work a task asks its agent for, new or taken up again. */
const workFor = (task: QueuedTask, crib: Pick<RunningCrib, "tasks" | "critters">): string => {
  const earlier = crib.tasks.find(({ id }) => id === task.followUpOf);

  if (earlier === undefined) {
    return task.queuedBy === null ? task.title : askedBy(task, crib);
  }

  return [
    `This takes up earlier work in this checkout again. The earlier task was: ${earlier.title}`,
    earlier.state === "done"
      ? `When it finished, its agent said:\n\n${earlier.report ?? "Done."}`
      : `It didn't finish:\n\n${earlier.report ?? "It stopped before it finished."}\n\n` +
        "Look at what it left before you start, since it may have stopped partway through a change.",
    ...(earlier.message === null
      ? []
      : [`Someone also told its agent this, which it never heard: ${earlier.message.text}`]),
    `Someone looked it over and sent it back. What's left to do: ${task.title}`,
  ].join("\n\n");
};

/**
 * What a task's agent is asked to do. New work is its title as it was asked,
 * saying who asked when another critter's agent queued it; work sent back
 * tells the agent, which starts with no memory of the earlier task, what
 * that task was, what its agent said it did, and what's left. Work that
 * didn't finish may have stopped partway through a change, so the agent
 * looks first, and a message the earlier agent never heard goes along.
 *
 * A task that only looks into something starts by saying so, since its
 * agent can't change anything, and asks for what it found to be filed as a
 * note, where the household reads it. An agent with neighbours whose agents
 * could help is told it can ask them.
 */
export const promptFor = (
  task: QueuedTask,
  crib: Pick<RunningCrib, "tasks" | "critters">,
): string =>
  [
    ...(task.scout ? [lookingBrief] : []),
    workFor(task, crib),
    memoryBrief,
    ...(crib.critters.some(({ id, home }) => id !== task.critterId && home !== null)
      ? [askingBrief]
      : []),
  ].join("\n\n");
