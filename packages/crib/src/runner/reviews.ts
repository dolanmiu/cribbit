import { finishedTaskStates, limits, type TaskState } from "@cribbit/models";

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
 * What work someone stopped says of itself: that it was stopped, then how
 * far its agent had got, as it last said, for whoever reads it later.
 */
export const stoppedReport = (said: string | undefined): string => {
  const stopped = "Stopped before it finished, so its changes may be half made.";

  return cutTo(
    said === undefined || said.length === 0 ? stopped : `${stopped} Its agent had said:\n\n${said}`,
    limits.report,
  );
};

/**
 * How a task ends, from how its agent's work went: its state, the report
 * kept on it, and the line its runner shows. Work someone stopped says so,
 * unless it finished first. Work left somewhere apart from the checkout says
 * where first, so whoever looks it over knows where to look.
 */
export const taskEnding = (
  title: string,
  outcome: { readonly ok: boolean; readonly summary: string; readonly said?: string },
  stopped: boolean,
  left: string | null,
): { readonly state: "done" | "failed"; readonly report: string; readonly line: string } => {
  const stoppedFirst = stopped && !outcome.ok;
  const report = stoppedFirst ? stoppedReport(outcome.said) : reportOf(outcome);

  return {
    state: outcome.ok ? "done" : "failed",
    report: left === null ? report : cutTo(`${left}\n\n${report}`, limits.report),
    line: stoppedFirst
      ? `Stopped: ${title}`
      : `${outcome.ok ? "Done" : "Failed"}: ${outcome.summary}`,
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
 * What a task's agent is asked to do. New work is its title as it was asked,
 * saying who asked when another critter's agent queued it; work sent back
 * tells the agent, which starts with no memory of the earlier task, what
 * that task was, what its agent said it did, and what's left.
 */
export const promptFor = (
  task: QueuedTask,
  crib: Pick<RunningCrib, "tasks" | "critters">,
): string => {
  const earlier = crib.tasks.find(({ id }) => id === task.followUpOf);

  if (earlier === undefined) {
    return task.queuedBy === null ? task.title : askedBy(task, crib);
  }

  return [
    `This takes up earlier work in this checkout again. The earlier task was: ${earlier.title}`,
    earlier.state === "done"
      ? `When it finished, its agent said:\n\n${earlier.report ?? "Done."}`
      : `It didn't finish:\n\n${earlier.report ?? "It stopped before it finished."}`,
    `Someone looked it over and sent it back. What's left to do: ${task.title}`,
  ].join("\n\n");
};
