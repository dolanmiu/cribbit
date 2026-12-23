import { limits } from "./limits";
import type { DocumentSchema, Timestamp } from "./schema";

/** The days of a week, as a shift names them. */
export const weekdays = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;

export type Weekday = (typeof weekdays)[number];

/**
 * How a critter's schedule is kept small. Every shift is a turn of a real
 * agent, which costs its person tokens, so there are only so many of them.
 */
export const scheduleSettings = {
  /** The longest way of saying what someone would like the schedule to be. */
  askLength: 500,
  /** The most shifts a critter keeps. */
  mostShifts: 12,
  /** The most times a day one shift starts: once an hour, all day long. */
  mostTimes: 24,
  /** The least time between two starts of a shift on one day. */
  leastMinutesApart: 15,
  /** How long a critter's agent has to work out what someone asked for. */
  workOutWithinSeconds: 120,
} as const;

/** Work a critter does at the same times each week. */
export type ShiftDocument = {
  readonly days: readonly Weekday[];
  /** When it starts on each of those days, in minutes since midnight. */
  readonly times: readonly number[];
  /** What its agent is asked to do each time, which becomes the task's title. */
  readonly task: string;
  /**
   * The last start that has been seen to, in milliseconds since the epoch, or
   * when the shift was set. A start later than this is still to come or was missed.
   */
  readonly startedAtMs: number;
};

/** What someone would like a critter's schedule to be, in their own words. */
export type ScheduleAsk = {
  readonly id: string;
  readonly text: string;
  /** Why the critter's agent couldn't make shifts of it, or `null` while it has yet to try. */
  readonly problem: string | null;
};

/**
 * When a critter goes to its workstation, and what for, under
 * `cribs/{cribId}/schedules/{critterId}`. Someone says what they'd like, the
 * critter's own agent turns it into shifts, and whatever runs the critter
 * queues each one's task as its time comes.
 *
 * It's kept apart from the critter, as who it is is kept, since it sets an
 * agent going on somebody's own computer: only they may change it, and their
 * runner follows nobody else's.
 */
export type ScheduleDocument = {
  /** The shifts it keeps, by id. */
  readonly shifts: Readonly<Record<string, ShiftDocument>>;
  readonly ask: ScheduleAsk | null;
  /** The IANA time zone the times are in: that of whoever last said what they'd like. */
  readonly timeZone: string;
  readonly writtenBy: string;
  readonly writtenAt: Timestamp;
};

export const scheduleSchema: DocumentSchema<ScheduleDocument> = {
  shifts: { kind: "map", maxSize: scheduleSettings.mostShifts },
  ask: {
    kind: "shape",
    nullable: true,
    fields: {
      id: { kind: "string", maxLength: limits.id },
      text: { kind: "string", maxLength: scheduleSettings.askLength },
      problem: { kind: "string", maxLength: limits.problem, nullable: true },
    },
  },
  timeZone: { kind: "string", maxLength: limits.timeZone },
  writtenBy: { kind: "string", maxLength: limits.id },
  writtenAt: { kind: "timestamp" },
};
