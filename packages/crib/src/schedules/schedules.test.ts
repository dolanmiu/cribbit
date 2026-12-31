import { describe, expect, it } from "vitest";

import { olderTaskDefaults } from "@punktown/models";

import type { QueuedTask } from "../runningCrib";
import { sampleCrib, sampleRunner } from "../sampleCrib.test-utils";
import { changeSchedule, type ScheduleContents } from "./changeSchedule";
import { scheduleOf, shiftsDue, type StoredSchedule, type StoredShift } from "./schedules";

const at = (iso: string): number => Date.parse(iso);

const calendar: StoredShift = {
  id: "calendar",
  days: ["mon", "tue", "wed", "thu", "fri"],
  times: [8 * 60],
  task: "Say what's on today",
  startedAtMs: at("2026-12-22T08:00:00Z"),
};
const schedule: StoredSchedule = {
  critterId: "pip",
  shifts: [calendar],
  ask: null,
  timeZone: "UTC",
  writtenBy: "ada",
};
const task = (state: QueuedTask["state"]): QueuedTask => ({
  ...olderTaskDefaults,
  id: "t",
  critterId: "pip",
  title: calendar.task,
  state,
  order: 0,
  updatedAtMs: 0,
});

describe("shiftsDue", () => {
  const due = (now: string, tasks: readonly QueuedTask[] = [], from = schedule) =>
    shiftsDue(from, tasks, at(now)).map(({ shift, atMs }) => [
      shift.id,
      new Date(atMs).toISOString(),
    ]);

  it("starts a shift as its time comes, and not before", () => {
    expect(due("2026-12-23T07:59:59Z")).toEqual([]);
    expect(due("2026-12-23T08:00:00Z")).toEqual([["calendar", "2026-12-23T08:00:00.000Z"]]);
  });

  it("starts one missed while its computer was off once, however long that was", () => {
    expect(due("2026-12-27T10:00:00Z")).toEqual([["calendar", "2026-12-25T08:00:00.000Z"]]);

    const seenTo = [{ ...calendar, startedAtMs: at("2026-12-25T08:00:00Z") }];

    expect(due("2026-12-27T10:00:05Z", [], { ...schedule, shifts: seenTo })).toEqual([]);
  });

  it("waits for the last one to be done before asking for the same again", () => {
    expect(due("2026-12-23T09:00:00Z", [task("blocked")])).toEqual([]);
    expect(due("2026-12-23T09:00:00Z", [task("done")])).toHaveLength(1);
  });
});

describe("scheduleOf", () => {
  const crib = sampleCrib();
  const runBy = (uid: string, heartbeatAtMs: number) => ({
    critters: [{ ...crib.critters[0], id: "pip", runner: "r" }],
    runners: [sampleRunner({ id: "r", uid, heartbeatAtMs })],
  });

  it("is only ever what the person whose computer runs the critter wrote", () => {
    expect(scheduleOf(runBy("ada", 1000), [schedule], "pip", 1000)).toBe(schedule);
    expect(scheduleOf(runBy("sam", 1000), [schedule], "pip", 1000)).toBeNull();
    // With nobody running it, there's only the word of whoever wrote it last.
    expect(scheduleOf(runBy("sam", 1000), [schedule], "pip", 60 * 60_000)).toBe(schedule);
    expect(scheduleOf(runBy("ada", 1000), [schedule], "clover", 1000)).toBeNull();
  });
});

describe("changeSchedule", () => {
  const { days, times, task: work, startedAtMs } = calendar;
  const kept = { days, times, task: work, startedAtMs };
  const contents: ScheduleContents = {
    shifts: { calendar: kept },
    ask: { id: "ask-1", text: "And tidy up on Fridays at 5", problem: null },
    timeZone: "UTC",
  };
  const tidy = { days: ["fri"], times: [17 * 60], task: "Tidy up" } as const;
  const settle = (shifts: readonly Pick<StoredShift, "days" | "times" | "task">[]) =>
    ({
      kind: "settle",
      askId: "ask-1",
      was: [calendar],
      shifts,
      nowMs: 99,
      newId: () => "new",
    }) as const;

  it("keeps the shifts its agent left alone as they were, and counts new ones from now", () => {
    expect(changeSchedule(contents, settle([calendar, tidy]))).toEqual({
      shifts: { calendar: kept, new: { ...tidy, startedAtMs: 99 } },
      ask: null,
      timeZone: "UTC",
    });
    expect(changeSchedule(contents, settle([]))?.shifts).toEqual({});
  });

  it("leaves out a shift someone removed while its agent was thinking", () => {
    const removed = changeSchedule(contents, { kind: "removeShift", shiftId: "calendar" });

    expect(removed?.shifts).toEqual({});
    expect(
      Object.keys(changeSchedule(removed ?? contents, settle([calendar, tidy]))?.shifts ?? {}),
    ).toEqual(["new"]);
  });

  it("has nothing to say to an ask that was taken back or asked again", () => {
    const again = changeSchedule(contents, {
      kind: "ask",
      id: "ask-2",
      text: "Fridays at 4",
      timeZone: "Europe/Paris",
    });

    expect(again).toMatchObject({ timeZone: "Europe/Paris", ask: { id: "ask-2", problem: null } });
    expect(changeSchedule(again ?? contents, settle([tidy]))).toBeNull();
    expect(
      changeSchedule({ ...contents, ask: null }, { kind: "fail", askId: "ask-1", problem: "No." }),
    ).toBeNull();
    expect(changeSchedule({ ...contents, ask: null }, { kind: "dropAsk" })).toBeNull();
  });

  it("sees to each start once", () => {
    const start = { kind: "start", shiftId: "calendar", atMs: calendar.startedAtMs + 1 } as const;
    const started = changeSchedule(contents, start);

    expect(started?.shifts.calendar.startedAtMs).toBe(start.atMs);
    expect(changeSchedule(started ?? contents, start)).toBeNull();
    expect(changeSchedule(contents, { ...start, shiftId: "gone" })).toBeNull();
  });
});
