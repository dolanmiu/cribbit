import { type Weekday, weekdays } from "@punktown/models";

/** A day on the calendar, wherever it's read. */
export type CalendarDay = {
  readonly year: number;
  /** From 1, as people count them. */
  readonly month: number;
  readonly day: number;
};

const formats = new Map<string, Intl.DateTimeFormat>();

const options = {
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  hourCycle: "h23",
} as const;

/** A clock reading in `timeZone`, or this computer's own when nobody has heard of it. */
const formatIn = (timeZone: string): Intl.DateTimeFormat => {
  const made = formats.get(timeZone);

  if (made !== undefined) {
    return made;
  }

  const format = (() => {
    try {
      return new Intl.DateTimeFormat("en-GB", { ...options, timeZone });
    } catch {
      return new Intl.DateTimeFormat("en-GB", options);
    }
  })();

  formats.set(timeZone, format);

  return format;
};

/** What a clock and a calendar on the wall say in `timeZone` at `atMs`. */
export const wallClockAt = (
  timeZone: string,
  atMs: number,
): CalendarDay & { readonly minutes: number } => {
  const parts = new Map(
    formatIn(timeZone)
      .formatToParts(atMs)
      .map(({ type, value }) => [type, Number(value)]),
  );
  const part = (type: Intl.DateTimeFormatPartTypes): number => parts.get(type) ?? 0;

  return {
    year: part("year"),
    month: part("month"),
    day: part("day"),
    minutes: part("hour") * 60 + part("minute"),
  };
};

/** The moment it would be if the wall clock were read as UTC. */
const asUtc = ({ year, month, day }: CalendarDay, minutes: number): number =>
  Date.UTC(year, month - 1, day, 0, minutes);

/** How far ahead of UTC the wall clock in `timeZone` is at `atMs`. */
const aheadBy = (timeZone: string, atMs: number): number => {
  const read = wallClockAt(timeZone, atMs);

  return asUtc(read, read.minutes) - Math.floor(atMs / 60_000) * 60_000;
};

/**
 * When the wall clock in `timeZone` reads `minutes` past midnight on `day`.
 * How far the zone is from UTC depends on the moment, which is what's being
 * asked for, so it's looked up twice: the second time from close enough to be
 * right either side of the clocks changing. A time the clocks skip comes out
 * just after they do.
 */
export const momentAt = (timeZone: string, day: CalendarDay, minutes: number): number => {
  const read = asUtc(day, minutes);
  const near = read - aheadBy(timeZone, read);

  return read - aheadBy(timeZone, near);
};

/** The day `days` after `day`, or before it if it's negative. */
export const dayAfter = ({ year, month, day }: CalendarDay, days: number): CalendarDay => {
  const moved = new Date(Date.UTC(year, month - 1, day + days));

  return {
    year: moved.getUTCFullYear(),
    month: moved.getUTCMonth() + 1,
    day: moved.getUTCDate(),
  };
};

/** Which day of the week a calendar day falls on. */
export const weekdayOf = (day: CalendarDay): Weekday =>
  // JavaScript's weeks start on Sunday, and a schedule's on Monday.
  weekdays[(new Date(asUtc(day, 0)).getUTCDay() + 6) % 7];

/** The next midnight in `timeZone` after `atMs`, when a new day starts there. */
export const midnightAfter = (timeZone: string, atMs: number): number =>
  momentAt(timeZone, dayAfter(wallClockAt(timeZone, atMs), 1), 0);
