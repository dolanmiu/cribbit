import { limits, scheduleSettings, type Weekday, weekdays } from "@cribbit/models";

import { cutTo } from "../runner/reviews";
import type { NewShift, StoredSchedule } from "./schedules";
import { clockWords } from "./shiftWords";
import { wallClockAt, weekdayOf } from "./wallClock";

/** What an agent made of what someone asked for: the shifts to keep, or why it couldn't. */
export type WorkedOut =
  | { readonly kind: "shifts"; readonly shifts: readonly NewShift[] }
  | { readonly kind: "problem"; readonly problem: string };

/** A shift as the agent reads and writes it, with its times as a clock shows them. */
const asSaid = ({ days, times, task }: NewShift) => ({ days, times: times.map(clockWords), task });

const { mostShifts, mostTimes, leastMinutesApart } = scheduleSettings;

/**
 * What a critter's agent is asked, to turn what someone said into shifts. It
 * gives back the whole schedule, so saying "make it 9 instead" or "stop the
 * Friday one" works as well as adding to it.
 */
export const schedulePrompt = (
  name: string,
  { shifts, timeZone }: Pick<StoredSchedule, "shifts" | "timeZone">,
  text: string,
  nowMs: number,
): string => {
  const now = wallClockAt(timeZone, nowMs);
  const example = {
    shifts: [
      { days: ["mon", "thu"], times: ["08:00"], task: "Read my calendar and say what's on" },
    ],
  };

  return [
    `You're ${name}, a critter in a Cribbit household where each critter is an AI agent. You keep a weekly schedule: at each time on it you go to your workstation and do the work it says. The person you work for has just said this about it:`,
    text,
    `Where they are it's ${clockWords(now.minutes)} on ${weekdayOf(now)}, ${now.year}-${String(now.month).padStart(2, "0")}-${String(now.day).padStart(2, "0")}. Times are theirs.`,
    shifts.length === 0
      ? "Your schedule is empty so far."
      : `Your schedule so far:\n\n${JSON.stringify({ shifts: shifts.map(asSaid) })}`,
    `Work out your whole schedule as it should be from now on, and reply with it alone, as JSON like this:\n\n${JSON.stringify(example)}`,
    [
      `- days: any of ${weekdays.join(", ")}.`,
      `- times: when to start on each of those days, on a 24-hour clock. For something every hour from 9 to 5, list every one. At most ${mostTimes} a day, at least ${leastMinutesApart} minutes apart.`,
      `- task: what to do each time, as an instruction to you, in at most ${limits.title} characters. It's all you'll be told when the time comes, so leave nothing out, and leave the times out.`,
      `- Keep whatever they didn't ask to change exactly as it is, word for word. At most ${mostShifts} shifts.`,
      "- Don't do any of the work now. You have no tools here.",
    ].join("\n"),
    `The schedule is the same every week. If they asked for something it can't hold, such as a job to do once, or you can't tell when or what they mean, reply instead with {"problem": "..."}, saying what's wrong to them in one short, plain sentence.`,
  ].join("\n\n");
};

const problem = (said: string): WorkedOut => ({
  kind: "problem",
  problem: cutTo(said, limits.problem),
});

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** The JSON an agent said, whatever it said around it, or `null` if there's none to read. */
const jsonIn = (said: string): Readonly<Record<string, unknown>> | null => {
  try {
    const read: unknown = JSON.parse(said.slice(said.indexOf("{"), said.lastIndexOf("}") + 1));

    return isRecord(read) ? read : null;
  } catch {
    return null;
  }
};

/** A time on a 24-hour clock in minutes since midnight, or `null` if it isn't one. */
const minutesOf = (time: unknown): number | null => {
  const [, hours, minutes] = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(String(time)) ?? [];

  return hours === undefined ? null : Number(hours) * 60 + Number(minutes);
};

/** A shift as an agent said it, or `null` if it isn't one: no days, no times or nothing to do. */
const shiftFrom = (said: unknown): NewShift | null => {
  if (!isRecord(said) || !Array.isArray(said.days) || !Array.isArray(said.times)) {
    return null;
  }

  const saidDays: readonly unknown[] = said.days;
  const saidTimes = said.times.map(minutesOf);
  const days: readonly Weekday[] = weekdays.filter((day) => saidDays.includes(day));
  const times = [...new Set(saidTimes.filter((time) => time !== null))].sort((a, b) => a - b);
  const task = typeof said.task === "string" ? said.task.trim() : "";

  return days.length === 0 || times.length === 0 || saidTimes.includes(null) || task === ""
    ? null
    : { days, times, task: cutTo(task, limits.title) };
};

const isCrowded = ({ times }: NewShift): boolean =>
  times.length > mostTimes ||
  times.some((time, index) => index > 0 && time - times[index - 1] < leastMinutesApart);

/**
 * What an agent's reply comes to. An agent can say anything, so nothing is
 * kept unless all of it holds together: half a schedule would look like the
 * whole of one.
 */
export const workedOutFrom = (said: string): WorkedOut => {
  const reply = jsonIn(said);

  if (typeof reply?.problem === "string" && reply.problem.trim() !== "") {
    return problem(reply.problem.trim());
  }

  const shifts = Array.isArray(reply?.shifts) ? reply.shifts.map(shiftFrom) : [null];

  if (!shifts.every((shift) => shift !== null)) {
    return problem("Its agent's answer couldn't be read. Try saying it another way.");
  }

  if (shifts.length > mostShifts) {
    return problem(`That's more than the ${mostShifts} shifts a critter can keep.`);
  }

  return shifts.some(isCrowded)
    ? problem(
        `That's too often: at most ${mostTimes} times a day, at least ${leastMinutesApart} minutes apart.`,
      )
    : { kind: "shifts", shifts };
};
