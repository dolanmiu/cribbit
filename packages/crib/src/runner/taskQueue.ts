import type { AgentStatus, StoredNeeds } from "@cribbit/models";

import { minuteAt } from "../clock";
import { needsAt } from "../needs/needsAt";
import type { QueuedTask, RunningCrib } from "../runningCrib";

const byOrder = (a: QueuedTask, b: QueuedTask): number => a.order - b.order;

/** A critter's tasks, first in the queue first. */
function tasksOf(crib: RunningCrib, critterId: string): QueuedTask[] {
  return crib.tasks.filter((task) => task.critterId === critterId).sort(byOrder);
}

/** The task a critter should take up next: its first one still waiting, if any. */
export function nextTask(crib: RunningCrib, critterId: string): QueuedTask | null {
  return tasksOf(crib, critterId).find(({ state }) => state === "queued") ?? null;
}

/**
 * A critter's tasks that say they are under way although its runner isn't
 * working on them: left behind by a runner that stopped, crashed or lost the
 * critter mid-task. The agent's work on them was cut short, so the runner now
 * holding the critter marks them failed rather than running them again over
 * whatever half-done changes were left.
 */
export function strandedTasks(
  crib: RunningCrib,
  critterId: string,
  workingOn: string | null,
): QueuedTask[] {
  return tasksOf(crib, critterId).filter(
    ({ id, state }) => (state === "active" || state === "blocked") && id !== workingOn,
  );
}

/** Where a task added now goes: after every task the critter already has. */
export function nextOrder(crib: RunningCrib, critterId: string): number {
  return Math.max(-1, ...tasksOf(crib, critterId).map(({ order }) => order)) + 1;
}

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
 */
export function statusChange(
  crib: RunningCrib,
  critterId: string,
  status: AgentStatus,
  nowMs: number,
): StatusChange | null {
  const critter = crib.critters.find(({ id }) => id === critterId);

  if (critter === undefined) {
    return null;
  }

  const minute = minuteAt(crib.clock, nowMs);
  const { levels, tending } = needsAt(critter.needs, critter.status, minute);

  return { critterId, status, needs: { levels, tending, minute } };
}
