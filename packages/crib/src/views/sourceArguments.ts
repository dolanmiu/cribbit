import { weekdays } from "@punktown/models";

import {
  type CalendarDay,
  dayAfter,
  momentAt,
  wallClockAt,
  weekdayOf,
} from "../schedules/wallClock";

/** When a view is read, and the page of a chat it's read for, if it's for an older one. */
export type ReadingMoment = {
  readonly nowMs: number;
  /** The time zone of the computer reading, which is its person's own. */
  readonly timeZone: string;
  readonly older?: string;
};

const twoDigits = (value: number): string => String(value).padStart(2, "0");

const written = ({ year, month, day }: CalendarDay): string => {
  return `${year}-${twoDigits(month)}-${twoDigits(day)}`;
};

type Stand = (moment: ReadingMoment, days: number) => string;

/** What each `{{word}}` stands for, `days` later or earlier. */
const stands: Readonly<Record<string, Stand>> = {
  today: ({ nowMs, timeZone }, days) => written(dayAfter(wallClockAt(timeZone, nowMs), days)),
  monday: ({ nowMs, timeZone }, days) => {
    const today = wallClockAt(timeZone, nowMs);

    return written(dayAfter(today, days - weekdays.indexOf(weekdayOf(today))));
  },
  month: ({ nowMs, timeZone }, days) =>
    written(dayAfter({ ...wallClockAt(timeZone, nowMs), day: 1 }, days)),
  midnight: ({ nowMs, timeZone }, days) => {
    const day = dayAfter(wallClockAt(timeZone, nowMs), days);

    return new Date(momentAt(timeZone, day, 0)).toISOString();
  },
  now: ({ nowMs }, days) => new Date(nowMs + days * 86_400_000).toISOString(),
};

/** Every word an argument may hold, for telling an agent what it can use. */
export const argumentWords = [...Object.keys(stands), "older"];

const placeholder = /\{\{\s*([a-z]+)\s*(?:([+-])\s*(\d+))?\s*\}\}/gi;

/** Stands for an argument that has nothing to say this time, and is left out. */
const leftOut = Symbol("left out");

const fillText = (text: string, moment: ReadingMoment): string | typeof leftOut => {
  let isLeftOut = false;
  const filled = text.replace(placeholder, (whole, word: string, sign?: string, days?: string) => {
    if (word === "older") {
      isLeftOut ||= moment.older === undefined;

      return moment.older ?? "";
    }

    if (!Object.hasOwn(stands, word)) {
      throw new Error(
        `${whole} means nothing in a view's arguments: use ${argumentWords.join(", ")}`,
      );
    }

    return stands[word](moment, Number(`${sign ?? ""}${days ?? 0}`));
  });

  return isLeftOut ? leftOut : filled;
};

const fill = (value: unknown, moment: ReadingMoment): unknown => {
  if (typeof value === "string") {
    return fillText(value, moment);
  }

  if (Array.isArray(value)) {
    return value.map((each) => fill(each, moment)).filter((each) => each !== leftOut);
  }

  return typeof value === "object" && value !== null
    ? fillArguments(value as Readonly<Record<string, unknown>>, moment)
    : value;
};

/**
 * A source's arguments as its tool is called with them at `moment`: each
 * `{{today}}` or `{{midnight+7}}` worked out, so a view of this week is still
 * of this week next week. One that asks for an older page of a chat is left
 * out of an ordinary reading, which starts from the newest.
 */
export const fillArguments = (
  given: Readonly<Record<string, unknown>>,
  moment: ReadingMoment,
): Record<string, unknown> => {
  return Object.fromEntries(
    Object.entries(given)
      .map(([name, value]) => [name, fill(value, moment)] as const)
      .filter(([, value]) => value !== leftOut),
  );
};
