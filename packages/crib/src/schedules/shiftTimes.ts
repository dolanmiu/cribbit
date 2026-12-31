import type { ShiftDocument } from "@punktown/models";

import { type CalendarDay, dayAfter, momentAt, wallClockAt, weekdayOf } from "./wallClock";

type Timed = Pick<ShiftDocument, "days" | "times">;

/** When a shift starts on `day`, which is never if it isn't one of its days. */
const startsOn = ({ days, times }: Timed, timeZone: string, day: CalendarDay): number[] =>
  days.includes(weekdayOf(day)) ? times.map((minutes) => momentAt(timeZone, day, minutes)) : [];

/** Today and the seven days after it, or before it, nearest first: a whole week, both ends in. */
const week = [0, 1, 2, 3, 4, 5, 6, 7] as const;

/** The first of `days` with a start that `wanted` allows, and its starts. */
const firstStarts = (
  shift: Timed,
  timeZone: string,
  nowMs: number,
  direction: 1 | -1,
  wanted: (atMs: number) => boolean,
): readonly number[] => {
  const today = wallClockAt(timeZone, nowMs);

  // Stops at the first day with one, since each start takes some working out.
  for (const days of week) {
    const starts = startsOn(shift, timeZone, dayAfter(today, days * direction)).filter(wanted);

    if (starts.length > 0) {
      return starts;
    }
  }

  return [];
};

/** When a shift last started, or should have, by `nowMs`, or `null` if it never does. */
export const lastStart = (shift: Timed, timeZone: string, nowMs: number): number | null => {
  const starts = firstStarts(shift, timeZone, nowMs, -1, (atMs) => atMs <= nowMs);

  return starts.length === 0 ? null : Math.max(...starts);
};

/** When a shift next starts after `nowMs`, or `null` if it never does. */
export const nextStart = (shift: Timed, timeZone: string, nowMs: number): number | null => {
  const starts = firstStarts(shift, timeZone, nowMs, 1, (atMs) => atMs > nowMs);

  return starts.length === 0 ? null : Math.min(...starts);
};
