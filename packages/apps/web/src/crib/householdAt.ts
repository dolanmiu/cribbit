import type { AgentStatus } from "@cribbit/core/domain";
import { runnerTimings, type StoredNeeds, type TaskState } from "@cribbit/models";

import type { Critter, Household } from "../critters/critter";
import type { CritterNeeds } from "../critters/needs/needs";
import { passMinute } from "../critters/needs/passMinute";
import { millisecondsPerMinute } from "../meadowLife/meadowLife";
import type { InhabitedCrib, QueuedTask, SharedClock } from "./cribSnapshot";

/** How long the clock runs on after a running computer last kept it. */
const clockLapseMs = runnerTimings.clockLapseSeconds * 1000;

/** The real moment the clock stops unless someone keeps it running before then. */
export function clockStopsAt(clock: SharedClock): number {
  return clock.keptAtMs + clockLapseMs;
}

/**
 * The meadow minute the shared clock reads at `nowMs`. Time stops where the
 * clock lapsed, so a crib nobody is running waits where it was left.
 */
export function minuteAt(clock: SharedClock, nowMs: number): number {
  const perMinute = millisecondsPerMinute[clock.speed];

  if (perMinute === null) {
    return clock.minute;
  }

  const ranUntil = Math.min(nowMs, clockStopsAt(clock));

  return clock.minute + Math.max(0, Math.floor((ranUntil - clock.setAtMs) / perMinute));
}

/**
 * A critter's needs at `minute`, lived through minute by minute from where they
 * were stored. The simulation is deterministic, so every player who replays the
 * same snapshot to the same minute sees the same needs.
 */
export function needsAt(stored: StoredNeeds, status: AgentStatus, minute: number): CritterNeeds {
  let needs: CritterNeeds = { levels: stored.levels, tending: stored.tending };

  for (let at = stored.minute; at < minute; at += 1) {
    needs = passMinute(needs, status);
  }

  return needs;
}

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
export function currentTask(tasks: readonly QueuedTask[], critterId: string): string {
  const [first] = tasks
    .filter((task) => task.critterId === critterId)
    .sort((a, b) => taskPriority[a.state] - taskPriority[b.state] || a.order - b.order);

  return first?.title ?? idleTask;
}

/** The household at `minute`. */
export function householdAt(crib: InhabitedCrib, minute: number): Household {
  const [first, ...rest] = crib.critters.map((critter): Critter => ({
    id: critter.id,
    name: critter.name,
    species: critter.species,
    status: critter.status,
    task: currentTask(crib.tasks, critter.id),
    needs: needsAt(critter.needs, critter.status, minute),
  }));

  return [first, ...rest];
}
