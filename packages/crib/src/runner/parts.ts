import { delegationSettings, finishedTaskStates, type TaskState } from "@punktown/models";

import type { QueuedTask, RunningCrib } from "../runningCrib";
import { awaitedBy } from "./awaited";

type Tasks = Pick<RunningCrib, "tasks">;

const isFinished = (state: TaskState): boolean =>
  (finishedTaskStates as readonly TaskState[]).includes(state);

/** Where a part comes among its job's: what's over, then what's in hand, then what waits. */
const placeOf: Readonly<Record<TaskState, number>> = {
  done: 0,
  failed: 0,
  active: 1,
  blocked: 1,
  queued: 2,
};

/**
 * The parts a manager's agent has shared the job `jobId` out in, as they
 * stand: the latest try at each, since one sent back is the same part again.
 */
export const partsOf = (jobId: string, { tasks }: Tasks): readonly QueuedTask[] => {
  const parts = tasks.filter(({ partOf }) => partOf === jobId);
  const triedAgain = new Set(parts.map(({ followUpOf }) => followUpOf));

  return parts
    .filter(({ id }) => !triedAgain.has(id))
    .sort((a, b) => placeOf[a.state] - placeOf[b.state] || a.order - b.order);
};

/**
 * Whether a task will never start as things stand, since work it waits for
 * didn't finish, was taken back, or will never start either.
 */
export const isStuck = (
  task: QueuedTask,
  crib: Tasks,
  above: ReadonlySet<string> = new Set(),
): boolean =>
  task.state === "queued" &&
  awaitedBy(task, crib).some(
    ({ latest }) =>
      latest === null ||
      latest.state === "failed" ||
      above.has(latest.id) ||
      isStuck(latest, crib, new Set([...above, task.id])),
  );

/**
 * Whether nothing more will come of a part until its manager does something
 * about it: it's over, or it will never start.
 */
export const isSettled = (part: QueuedTask, crib: Tasks): boolean =>
  isFinished(part.state) || isStuck(part, crib);

/** The parts of a job somebody is still at work on, or has yet to start. */
export const partsAwaited = (jobId: string, crib: Tasks): readonly QueuedTask[] =>
  partsOf(jobId, crib).filter((part) => !isSettled(part, crib));

/**
 * Whether a job put back in the queue has nothing to take it up again for
 * yet: parts of it are still to come in, and nobody has told its agent
 * anything meanwhile. So a manager is only woken with everything it waits
 * for to hand, and its critter gets on with other work, or its day, till then.
 */
export const waitsForParts = (task: QueuedTask, crib: Tasks): boolean =>
  task.message === null && partsAwaited(task.id, crib).length > 0;

/** The jobs `task` is a part of, from its own manager's up to what a person asked for. */
export const jobsAbove = (task: QueuedTask, { tasks }: Tasks): readonly QueuedTask[] => {
  const up = (from: QueuedTask, above: readonly QueuedTask[]): readonly QueuedTask[] => {
    const job = tasks.find(({ id }) => id === from.partOf);

    return job === undefined || above.includes(job) ? above : up(job, [...above, job]);
  };

  return up(task, []);
};

/** Whether `task` has been handed down as far as work goes, so it's done rather than shared out. */
export const isDeepest = (task: QueuedTask, crib: Tasks): boolean =>
  jobsAbove(task, crib).length >= delegationSettings.deepest;

/**
 * Whether `critterId` has shared a job out and is waiting for its team, so
 * the meadow says so rather than that it's done, or has nothing on.
 */
export const isTeamAtWork = (critterId: string, crib: Tasks): boolean =>
  crib.tasks.some(
    (task) =>
      task.critterId === critterId &&
      task.state === "queued" &&
      partsAwaited(task.id, crib).length > 0,
  );

/** What `hired` has of `manager`'s work and has yet to hand in. */
export const workBetween = (
  { tasks }: Tasks,
  manager: string,
  hired: string,
): readonly QueuedTask[] =>
  tasks.filter(
    ({ partOf, queuedBy, critterId, state }) =>
      partOf !== null && queuedBy === manager && critterId === hired && !isFinished(state),
  );
