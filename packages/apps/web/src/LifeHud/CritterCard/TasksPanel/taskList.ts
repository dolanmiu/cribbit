import { type Awaited, awaitedBy, type QueuedTask, spendOf, totalWords } from "@cribbit/crib";
import { knownAgents } from "@cribbit/crib/agents";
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
  /** An agent's finished work can be taken back, once each ask is answered. */
  readonly canUndo: boolean;
  /** What came of taking its changes back, or that it's being done; `null` until someone asks. */
  readonly undo: string | null;
  /** What came of merging its pull request, or that it's being done; `null` unless it was asked. */
  readonly merge: string | null;
  /** The critter whose agent queued it, by name; `null` when a person did. */
  readonly from: string | null;
  /** The work it waits for before it can start, in words; `null` when it waits for none. */
  readonly after: string | null;
  /** The agent it asked for, in words, such as "With Codex"; `null` when it left it to the checkout. */
  readonly agent: string | null;
  /** Whether it's a question to look into, which its agent answers changing nothing. */
  readonly scout: boolean;
  /** Whether its work is opened as a pull request once it's done. */
  readonly pullRequest: boolean;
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
  /** What the critter's agents' work has cost so far, in words; `null` before any says. */
  readonly spent: string | null;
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

/** What finished work says while the computer that did it takes its changes back. */
const takingBack = "Taking its changes back";

/** What accepted work says while the computer that opened its pull request merges it. */
const merging = "Merging its pull request";

/** What a waiting task says while other work holds it up, in place of "Waiting". */
const heldUpLabel = "Held up";

const inWords = new Intl.ListFormat("en", { type: "conjunction" });

/**
 * A critter's tasks as a short timeline: the last one it finished, the one in
 * hand, then what waits, in queue order. Older finished work drops off, and a
 * long queue is cut short with a count, so the card stays small over the meadow.
 * Work another critter's agent queued names that critter, from `critters`,
 * a task held up by other work (`awaitedBy`) says what it's after, and one
 * that asked for an agent of its own says which. What
 * all its work has cost is added up, so an expensive critter stands out.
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
  const total = spendOf(tasks, critterId);
  const open = mine.filter((task) => placeOf[task.state] > 0);
  const nameOf = (id: string | null, unknown: string) =>
    critters.find((critter) => critter.id === id)?.name ?? unknown;
  // Another critter's work names that critter, and work that won't come says so.
  const awaitedWords = ({ latest }: Awaited): string =>
    latest === null
      ? "work that was taken back"
      : `“${latest.title}”` +
        (latest.critterId === critterId
          ? ""
          : ` (${nameOf(latest.critterId, "another critter")})`) +
        (latest.state === "failed" ? ", which didn't finish" : "");
  const row = (task: QueuedTask): TaskRow => {
    const { id, title, state, queuedBy, stop, agent, scout, pullRequest, report, undo, merge } =
      task;
    const awaited = state === "queued" ? awaitedBy(task, { tasks }) : [];

    return {
      id,
      title,
      state,
      label:
        (stop === null ? undefined : stopping[state]) ??
        (awaited.length > 0 ? heldUpLabel : labels[state]),
      canWithdraw: state === "queued",
      canStop: isUnderWay(state) && stop === null,
      canUndo: placeOf[state] === 0 && report !== null && (undo === null || undo.said !== null),
      undo: undo === null ? null : (undo.said ?? takingBack),
      merge: merge === null ? null : (merge.said ?? merging),
      from: queuedBy === null ? null : nameOf(queuedBy, "Another critter"),
      after: awaited.length === 0 ? null : `After ${inWords.format(awaited.map(awaitedWords))}`,
      agent:
        agent === null
          ? null
          : `With ${knownAgents.find(({ id }) => id === agent)?.label ?? agent}`,
      scout,
      pullRequest,
    };
  };

  return {
    rows: [...finished, ...open.slice(0, listedOpenTasks)].map(row),
    open: open.length,
    unlisted: Math.max(0, open.length - listedOpenTasks),
    inHand: open.find((task) => isUnderWay(task.state) && task.stop === null)?.id ?? null,
    spent: total.tasks === 0 ? null : totalWords(total),
  };
};
