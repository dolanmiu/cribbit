import { type Weekday, weekdays } from "@punktown/models";

import type { NewShift } from "./schedules";
import { dayAfter, wallClockAt, weekdayOf } from "./wallClock";

const dayNames: Readonly<Record<Weekday, string>> = {
  mon: "Monday",
  tue: "Tuesday",
  wed: "Wednesday",
  thu: "Thursday",
  fri: "Friday",
  sat: "Saturday",
  sun: "Sunday",
};

/** Sets of days people have a word for. */
const dayWords: Readonly<Record<string, string>> = {
  [weekdays.join()]: "Every day",
  [weekdays.slice(0, 5).join()]: "Weekdays",
  [weekdays.slice(5).join()]: "Weekends",
};

/** Minutes since midnight as a clock shows them: "08:05". */
export const clockWords = (minutes: number): string =>
  [Math.floor(minutes / 60), minutes % 60].map((part) => String(part).padStart(2, "0")).join(":");

const listOf = (words: readonly string[]): string =>
  words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;

const daysOf = (days: readonly Weekday[]): string =>
  dayWords[days.join()] ??
  (days.length === 1
    ? `${dayNames[days[0]]}s`
    : listOf(days.map((day) => dayNames[day].slice(0, 3))));

/** The minutes between each of `times` and the next, if they're all the same. */
const evenGap = (times: readonly number[]): number | null => {
  const gaps = new Set(times.slice(1).map((time, index) => time - times[index]));
  const [gap] = gaps;

  return gaps.size === 1 ? gap : null;
};

const gapWords = (minutes: number): string =>
  minutes === 60
    ? "every hour"
    : minutes % 60 === 0
      ? `every ${minutes / 60} hours`
      : `every ${minutes} minutes`;

/** A few times are listed, and more are said by how far apart they are, or how many there are. */
const timesOf = (times: readonly number[]): string => {
  if (times.length <= 3) {
    return ` at ${listOf(times.map(clockWords))}`;
  }

  const gap = evenGap(times);
  const span = `from ${clockWords(times[0])} to ${clockWords(times[times.length - 1])}`;

  return gap === null ? `, ${times.length} times ${span}` : `, ${gapWords(gap)} ${span}`;
};

/** When a shift starts, as people say it: "Weekdays at 08:00". */
export const shiftWords = ({ days, times }: Pick<NewShift, "days" | "times">): string =>
  `${daysOf(days)}${timesOf(times)}`;

/** A moment in the week ahead, as someone in `timeZone` says it at `nowMs`: "tomorrow at 08:00". */
export const startWords = (atMs: number, timeZone: string, nowMs: number): string => {
  const at = wallClockAt(timeZone, atMs);
  const today = wallClockAt(timeZone, nowMs);
  const falls = (days: number): boolean => {
    const { year, month, day } = dayAfter(today, days);

    return year === at.year && month === at.month && day === at.day;
  };
  const day = falls(0)
    ? "today"
    : falls(1)
      ? "tomorrow"
      : `${falls(7) ? "next" : "on"} ${dayNames[weekdayOf(at)]}`;

  return `${day} at ${clockWords(at.minutes)}`;
};
