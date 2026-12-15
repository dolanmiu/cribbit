import type { QueuedTask } from "@cribbit/crib";
import type { TaskState } from "@cribbit/models";

/** One line of a critter's task list. */
export type TaskRow = {
  readonly id: string;
  readonly title: string;
  readonly state: TaskState;
  readonly label: string;
  /** Only a task no agent has started can be taken back. */
  readonly canWithdraw: boolean;
  /** Work under way can be stopped, once. */
  readonly canStop: boolean;
  /** The critter whose agent queued it, by name; `null` when a person did. */
  readonly from: string | null;
};

/** A critter's tasks as the card lists them. */
export type TaskList = {
  readonly rows: readonly TaskRow[];
  /** Tasks in hand or waiting, counted on the Tasks tab. */
  readonly open: number;
  /** Waiting tasks past the end of the list. */
  readonly unlisted: number;
  /** The task its agent is at work on, which it can be told something about; `null` for none. */
  readonly inHand: string | null;
};

/** How many tasks in hand or waiting the card lists before it just counts the rest. */
export const listedOpenTasks = 3;

/** Where each state sits in the list: what it last finished, then the work in hand, then what waits. */
const placeOf: Readonly<Record<TaskState, number>> = {
  done: 0,
  failed: 0,
  active: 1,
  blocked: 1,
  queued: 2,
};

/** Each state in the words the meadow uses for a critter's status. */
const labels: Readonly<Record<TaskState, string>> = {
  done: "Done",
  failed: "Didn't finish",
  active: "Working",
  blocked: "Needs you",
  queued: "Waiting",
};

/** What work someone asked to stop says, while it stops and once it has. */
const stopping: Readonly<Partial<Record<TaskState, string>>> = {
  active: "Stopping",
  blocked: "Stopping",
  failed: "Stopped",
};

const isUnderWay = (state: TaskState): boolean => placeOf[state] === 1;

/**
 * A critter's tasks as a short timeline: the last one it finished, the one in
 * hand, then what waits, in queue order. Older finished work drops off, and a
 * long queue is cut short with a count, so the card stays small over the meadow.
 * Work another critter's agent queued names that critter, from `critters`.
 */
export const taskList = (
  tasks: readonly QueuedTask[],
  critterId: string,
  critters: readonly { readonly id: string; readonly name: string }[] = [],
): TaskList => {
  const mine = tasks
    .filter((task) => task.critterId === critterId)
    .sort((a, b) => placeOf[a.state] - placeOf[b.state] || a.order - b.order);
  const finished = mine.filter((task) => placeOf[task.state] === 0).slice(-1);
  const open = mine.filter((task) => placeOf[task.state] > 0);
  const row = ({ id, title, state, queuedBy, stop }: QueuedTask): TaskRow => ({
    id,
    title,
    state,
    label: (stop === null ? undefined : stopping[state]) ?? labels[state],
    canWithdraw: state === "queued",
    canStop: isUnderWay(state) && stop === null,
    from:
      queuedBy === null
        ? null
        : (critters.find(({ id: asker }) => asker === queuedBy)?.name ?? "Another critter"),
  });

  return {
    rows: [...finished, ...open.slice(0, listedOpenTasks)].map(row),
    open: open.length,
    unlisted: Math.max(0, open.length - listedOpenTasks),
    inHand: open.find((task) => isUnderWay(task.state) && task.stop === null)?.id ?? null,
  };
};
