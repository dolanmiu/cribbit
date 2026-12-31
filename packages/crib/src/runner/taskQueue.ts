import type { AgentStatus, StoredNeeds } from "@punktown/models";

import { minuteAt } from "../clock";
import type { NeedKind } from "../needs/needs";
import { critterNeedsAt } from "../needs/needsAt";
import { breaksOf, findNeglectedNeed, mayStartBreak } from "../needs/passMinute";
import type { QueuedTask, RunningCrib } from "../runningCrib";
import { awaitedBy } from "./awaited";
import { waitsForParts } from "./parts";

const byOrder = (a: QueuedTask, b: QueuedTask): number => a.order - b.order;

/** A critter's tasks, first in the queue first. */
const tasksOf = (crib: RunningCrib, critterId: string): QueuedTask[] => {
  return crib.tasks.filter((task) => task.critterId === critterId).sort(byOrder);
};

/**
 * The task a critter should take up next: its first one still waiting that
 * waits for no other work, if any. One held up by another critter's work is
 * passed over until that's done, so the rest of the queue keeps moving, and
 * so is a job whose parts are still to come in, or that someone has stopped
 * as it waited for them. `passesOver` leaves out any its runner has already
 * seen to, which the crib may not show yet.
 */
export const nextTask = (
  crib: RunningCrib,
  critterId: string,
  passesOver: (task: QueuedTask) => boolean = () => false,
): QueuedTask | null => {
  return (
    tasksOf(crib, critterId).find(
      (task) =>
        task.state === "queued" &&
        task.stop === null &&
        !passesOver(task) &&
        awaitedBy(task, crib).length === 0 &&
        !waitsForParts(task, crib),
    ) ?? null
  );
};

/**
 * A critter's tasks that say they are under way although its runner isn't
 * working on them: left behind by a runner that stopped, crashed or lost the
 * critter mid-task. The agent's work on them was cut short, so the runner now
 * holding the critter marks them failed rather than running them again over
 * whatever half-done changes were left.
 */
export const strandedTasks = (
  crib: RunningCrib,
  critterId: string,
  workingOn: string | null,
): QueuedTask[] => {
  return tasksOf(crib, critterId).filter(
    ({ id, state }) => (state === "active" || state === "blocked") && id !== workingOn,
  );
};

/** Where a task added now goes: after every task the critter already has. */
export const nextOrder = (crib: RunningCrib, critterId: string): number => {
  return Math.max(-1, ...tasksOf(crib, critterId).map(({ order }) => order)) + 1;
};

/** A critter's new status, with its needs taken as they stand at the change. */
export type StatusChange = {
  readonly critterId: string;
  readonly status: AgentStatus;
  readonly needs: StoredNeeds;
};

/**
 * What to write when a critter's agent changes what it is doing at `nowMs`.
 * Needs drain by status, so they are replayed to now under the old status and
 * stored there; every player then replays them on from that minute under the
 * new one. `null` if the critter isn't in the crib.
 *
 * A critter that takes its breaks between tasks starts one the moment its task
 * ends if a need is low, rather than a minute later, so its runner sees the
 * break before it reaches for the next task. Its agent taking up work again
 * cuts any break short, as happens when the clock is paused mid-break.
 */
export const statusChange = (
  crib: RunningCrib,
  critterId: string,
  status: AgentStatus,
  nowMs: number,
): StatusChange | null => {
  const critter = crib.critters.find(({ id }) => id === critterId);

  if (critter === undefined) {
    return null;
  }

  const breaks = breaksOf(critter);
  const minute = minuteAt(crib.clock, nowMs);
  const { levels, tending } = critterNeedsAt(critter, minute);
  const nowTending = mayStartBreak(status, breaks) ? (tending ?? findNeglectedNeed(levels)) : null;

  return { critterId, status, needs: { levels, tending: nowTending, minute } };
};

/**
 * The need a critter is away seeing to at `nowMs`, which holds up its next
 * task until it's back, or `null`. A paused clock holds nothing up: needs
 * don't move while it's paused, so the break would never end, and the
 * household's work shouldn't wait on the life-sim.
 */
export const onBreak = (crib: RunningCrib, critterId: string, nowMs: number): NeedKind | null => {
  const critter = crib.critters.find(({ id }) => id === critterId);

  if (critter === undefined || crib.clock.speed === "pause") {
    return null;
  }

  const minute = minuteAt(crib.clock, nowMs);

  return critterNeedsAt(critter, minute).tending;
};
