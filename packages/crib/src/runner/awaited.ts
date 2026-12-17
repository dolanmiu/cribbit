import type { QueuedTask, RunningCrib } from "../runningCrib";

/**
 * A task another one waits for, as it stands now: the latest try at it, or
 * `null` when it's no longer in the crib, such as work someone took back.
 */
export type Awaited = {
  readonly id: string;
  readonly latest: QueuedTask | null;
};

/**
 * The last try at `task`: the work sent back or tried again after it, and
 * after that, as far as it goes. A task waiting for work that was sent back
 * waits for what came of it, not for the try someone turned down.
 */
const latestTryOf = (task: QueuedTask, tasks: readonly QueuedTask[]): QueuedTask => {
  const onFrom = (at: QueuedTask, seen: ReadonlySet<string>): QueuedTask => {
    const next = tasks.find(({ followUpOf }) => followUpOf === at.id);

    return next === undefined || seen.has(next.id) ? at : onFrom(next, new Set([...seen, next.id]));
  };

  return onFrom(task, new Set([task.id]));
};

/**
 * What a task still waits for, before its critter may take it up: each task
 * it names in `after` whose latest try isn't done yet. Work that didn't
 * finish, or was taken back, holds it up too, since a step that needs it
 * shouldn't start on top of work that isn't there: the meadow says so, and
 * someone can try that work again or take this task back. Done work counts
 * as soon as it's done, whether or not anyone has looked it over yet.
 */
export const awaitedBy = (task: QueuedTask, crib: Pick<RunningCrib, "tasks">): readonly Awaited[] =>
  task.after
    .map((id): Awaited => {
      const named = crib.tasks.find((candidate) => candidate.id === id);

      return { id, latest: named === undefined ? null : latestTryOf(named, crib.tasks) };
    })
    .filter(({ latest }) => latest?.state !== "done");
