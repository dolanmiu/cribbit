import type { ScheduleDocument, ShiftDocument } from "@punktown/models";

import type { NewShift, StoredShift } from "./schedules";

/** What a schedule holds, whoever wrote it. */
export type ScheduleContents = Pick<ScheduleDocument, "shifts" | "ask" | "timeZone">;

/** A change someone makes to a critter's schedule from its card. */
export type ScheduleEdit =
  /** Says what they'd like it to be, in their own words, with times where they are. */
  | {
      readonly kind: "ask";
      readonly id: string;
      readonly text: string;
      readonly timeZone: string;
    }
  /** Takes back what they last asked for, or puts away why it couldn't be done. */
  | { readonly kind: "dropAsk" }
  | { readonly kind: "removeShift"; readonly shiftId: string };

/** A change the critter's own runner makes as its agent works out what was asked. */
export type ScheduleAnswer =
  | {
      readonly kind: "settle";
      readonly askId: string;
      /** The shifts its agent was told it had. */
      readonly was: readonly StoredShift[];
      readonly shifts: readonly NewShift[];
      /** When its agent was asked, which is the time it went by. */
      readonly nowMs: number;
      readonly newId: () => string;
    }
  | { readonly kind: "fail"; readonly askId: string; readonly problem: string };

/** The critter's runner starting a shift. */
export type ScheduleStart = {
  readonly kind: "start";
  readonly shiftId: string;
  /** When the shift was to start. */
  readonly atMs: number;
};

export type ScheduleChange = ScheduleEdit | ScheduleAnswer | ScheduleStart;

/** Whether two shifts ask for the same work at the same times. */
const isSame = (a: NewShift, b: NewShift): boolean =>
  a.task === b.task && a.days.join() === b.days.join() && a.times.join() === b.times.join();

/**
 * The shifts kept once an agent has worked out what they should be. One it
 * left alone stays as it is, so it isn't started twice, and one it adds or
 * changes counts from when it was asked, so it doesn't start for a time already gone. One
 * someone removed while it was thinking stays removed.
 */
const settled = (
  shifts: ScheduleContents["shifts"],
  { was, shifts: wanted, nowMs, newId }: Extract<ScheduleAnswer, { kind: "settle" }>,
): ScheduleContents["shifts"] => {
  const kept = Object.entries(shifts);

  return Object.fromEntries(
    wanted.flatMap((shift): [string, ShiftDocument][] => {
      const known = kept.find(([, each]) => isSame(each, shift));

      if (known !== undefined) {
        return [known];
      }

      const { days, times, task } = shift;

      return was.some((each) => isSame(each, shift))
        ? []
        : [[newId(), { days, times, task, startedAtMs: nowMs }]];
    }),
  );
};

/**
 * What a schedule holds after `change`, or `null` when there's nothing left
 * to change: an ask someone has taken back or asked again, a shift someone
 * removed, or a start another runner has already seen to.
 */
export const changeSchedule = (
  schedule: ScheduleContents,
  change: ScheduleChange,
): ScheduleContents | null => {
  const { shifts, ask } = schedule;

  switch (change.kind) {
    case "ask": {
      const { id, text, timeZone } = change;

      return { shifts, ask: { id, text, problem: null }, timeZone };
    }
    case "dropAsk":
      return ask === null ? null : { ...schedule, ask: null };
    case "removeShift": {
      const { [change.shiftId]: removed, ...rest } = shifts;

      return removed === undefined ? null : { ...schedule, shifts: rest };
    }
    case "settle":
      return ask?.id === change.askId
        ? { ...schedule, shifts: settled(shifts, change), ask: null }
        : null;
    case "fail":
      return ask?.id === change.askId
        ? { ...schedule, ask: { ...ask, problem: change.problem } }
        : null;
    case "start": {
      const shift = shifts[change.shiftId];

      return shift === undefined || shift.startedAtMs >= change.atMs
        ? null
        : {
            ...schedule,
            shifts: { ...shifts, [change.shiftId]: { ...shift, startedAtMs: change.atMs } },
          };
    }
  }
};
