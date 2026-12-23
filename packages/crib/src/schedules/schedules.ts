import type { ScheduleDocument, ShiftDocument } from "@cribbit/models";

import { stillToDo } from "../furniture/hookTasks";
import { isLive } from "../runner/runnerDuties";
import type { QueuedTask, RunningCrib } from "../runningCrib";
import { lastStart } from "./shiftTimes";

/** A shift a critter keeps, as every reader sees it. */
export type StoredShift = ShiftDocument & { readonly id: string };

/** When a critter works, as every reader sees it, its earliest shift of the day first. */
export type StoredSchedule = Pick<ScheduleDocument, "ask" | "timeZone" | "writtenBy"> & {
  readonly critterId: string;
  readonly shifts: readonly StoredShift[];
};

/** A shift as a critter's agent works it out, before it's kept. */
export type NewShift = Pick<ShiftDocument, "days" | "times" | "task">;

/**
 * The schedule a critter goes by at `nowMs`, or `null` when it has none: one
 * its own person wrote. While a computer runs the critter, that's whoever's
 * computer it is, and otherwise whoever wrote it last.
 */
export const scheduleOf = (
  crib: Pick<RunningCrib, "critters" | "runners">,
  schedules: readonly StoredSchedule[],
  critterId: string,
  nowMs: number,
): StoredSchedule | null => {
  const held = crib.critters.find(({ id }) => id === critterId)?.runner ?? null;
  const runner = crib.runners.find(({ id }) => id === held);
  const written = schedules.find((each) => each.critterId === critterId) ?? null;

  return runner !== undefined && isLive(runner, nowMs) && runner.uid !== written?.writtenBy
    ? null
    : written;
};

/** A shift whose time has come, and when that was. */
export type DueShift = { readonly shift: StoredShift; readonly atMs: number };

/**
 * The shifts to start at `nowMs`. A shift is due once a start of its has
 * passed that nothing has seen to, so one missed while its computer was off
 * is due as soon as it's back, and only once, however many starts went by.
 *
 * A shift whose last task is still to do waits for it, so a critter that
 * can't keep up, or waits on someone's answer, isn't handed the same work again.
 */
export const shiftsDue = (
  { shifts, timeZone, critterId }: StoredSchedule,
  tasks: readonly QueuedTask[],
  nowMs: number,
): DueShift[] => {
  const waiting = new Set(
    tasks
      .filter((task) => task.critterId === critterId && stillToDo.has(task.state))
      .map(({ title }) => title),
  );

  return shifts.flatMap((shift) => {
    const atMs = lastStart(shift, timeZone, nowMs);

    return atMs !== null && atMs > shift.startedAtMs && !waiting.has(shift.task)
      ? [{ shift, atMs }]
      : [];
  });
};
