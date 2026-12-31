import { finishedTaskStates, limits, type TaskState } from "@punktown/models";

import type { QueuedTask, RunningCrib } from "../runningCrib";
import { jobsAbove } from "./parts";
import { nextOrder } from "./taskQueue";

const isFinished = (state: TaskState): boolean =>
  (finishedTaskStates as readonly TaskState[]).includes(state);

/**
 * Whether a part of a manager's job is for people to look over after all. The
 * manager's agent checks its parts, and people hear what came of the whole
 * job, so none asks while that's going on. Once what was first asked for is
 * over, a pull request it was delivered in still needs a person to accept it,
 * and a part that came in afterwards has nobody else to read it.
 */
const isLeftToPeople = (part: QueuedTask, crib: Pick<RunningCrib, "tasks">): boolean => {
  const asked = jobsAbove(part, crib).at(-1);

  return (
    asked === undefined ||
    (isFinished(asked.state) &&
      ((part.pullRequest && part.state === "done") || part.updatedAtMs > asked.updatedAtMs))
  );
};

/**
 * Whether finished work waits for someone to look it over: its agent said
 * what it did as it finished, and nobody has reviewed it yet. Work no agent
 * did, such as the sample household's, has nothing to read, so it never asks,
 * and nor does work someone stopped, since whoever stopped it has decided, or
 * a part of a job its manager's agent sees to.
 */
export const awaitsReview = (task: QueuedTask, crib: Pick<RunningCrib, "tasks">): boolean => {
  return (
    isFinished(task.state) &&
    task.report !== null &&
    task.review === null &&
    task.stop === null &&
    (task.partOf === null || isLeftToPeople(task, crib))
  );
};

/**
 * A critter's finished work waiting to be looked over, the earliest finished
 * first, so work is looked at in the order it was done.
 */
export const workToReview = (tasks: readonly QueuedTask[], critterId: string): QueuedTask[] => {
  return tasks
    .filter((task) => task.critterId === critterId && awaitsReview(task, { tasks }))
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
