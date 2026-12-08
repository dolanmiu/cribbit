import { breaksOf, needsAt, type QueuedTask } from "@cribbit/crib";
import type { TaskState } from "@cribbit/models";

import type { Critter, Household } from "../critters/critter";
import type { InhabitedCrib } from "./cribSnapshot";

/**
 * Which of a critter's tasks the HUD names: work in hand, then work waiting,
 * then what it last finished, each in queue order.
 */
const taskPriority: Readonly<Record<TaskState, number>> = {
  active: 0,
  blocked: 0,
  queued: 1,
  done: 2,
  failed: 2,
};

/** What the HUD says a critter that has never had a task is doing. */
export const idleTask = "Nothing queued";

/** The title of the task a critter is on, or would pick up next. */
export const currentTask = (tasks: readonly QueuedTask[], critterId: string): string => {
  const [first] = tasks
    .filter((task) => task.critterId === critterId)
    .sort((a, b) => taskPriority[a.state] - taskPriority[b.state] || a.order - b.order);

  return first?.title ?? idleTask;
};

/** The household at `minute`. */
export const householdAt = (crib: InhabitedCrib, minute: number): Household => {
  const [first, ...rest] = crib.critters.map((critter): Critter => ({
    id: critter.id,
    name: critter.name,
    species: critter.species,
    status: critter.status,
    task: currentTask(crib.tasks, critter.id),
    needs: needsAt(critter.needs, critter.status, minute, breaksOf(critter)),
    breaks: breaksOf(critter),
    activity: critter.activity,
  }));

  return [first, ...rest];
};
