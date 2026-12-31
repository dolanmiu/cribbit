import { describe, expect, it } from "vitest";

import { furnitureKinds, limits, olderTaskDefaults } from "@punktown/models";

import type { StoredHook } from "../firestore/furnitureStore";
import type { StandingPiece } from "../runningCrib";
import type { QueuedTask } from "../runningCrib";
import { furnitureSpecs } from "./catalogue";
import { hooksDue, lookAgainTitle, wireUpTitle } from "./hookTasks";

const today = furnitureSpecs.calendar.hooks[0];
const calendar: StandingPiece = { id: "cal-1", kind: "calendar", at: { x: 0, z: 4 }, rotation: 0 };
const hour = 60 * 60_000;

/** The calendar's `today`, wired by Pip to be looked up again hourly, last set at noon. */
const wired: StoredHook = {
  furnitureId: "cal-1",
  hook: "today",
  value: "Stand-up at 10",
  wiring: "Google Calendar",
  everyMinutes: 60,
  critterId: "pip",
  setAtMs: 12 * hour,
};

const due = (changes: Partial<Parameters<typeof hooksDue>[0]> = {}) => {
  return hooksDue({
    furniture: [calendar],
    hooks: [wired],
    tasks: [],
    critterId: "pip",
    nowMs: 13 * hour,
    lastAsked: new Map(),
    ...changes,
  }).map(({ title }) => title);
};

describe("hook tasks", () => {
  it("names the piece and what its hook shows, so an agent can find both", () => {
    expect(wireUpTitle("calendar", today, "cal-1")).toBe(
      `Wire up the Calendar's "What's on today" (piece cal-1) with the punktown tools`,
    );
    expect(lookAgainTitle("calendar", today, "cal-1")).toBe(
      `Look up the Calendar's "What's on today" again (piece cal-1), as it was wired up`,
    );
  });

  it("fits every hook's tasks in a task's title, even with a full-length piece id", () => {
    const pieceId = "768e7099-1f57-4f70-99a9-5e62dfe67706";

    for (const kind of furnitureKinds) {
      for (const hook of furnitureSpecs[kind].hooks) {
        expect(wireUpTitle(kind, hook, pieceId).length).toBeLessThanOrEqual(limits.title);
        expect(lookAgainTitle(kind, hook, pieceId).length).toBeLessThanOrEqual(limits.title);
      }
    }
  });
});

describe("hooksDue", () => {
  it("asks the critter that wired a hook to look it up again once its time comes", () => {
    expect(due({ nowMs: 12.5 * hour })).toEqual([]);
    expect(due()).toEqual([lookAgainTitle("calendar", today, "cal-1")]);
  });

  it("leaves hooks wired by someone else, set only when asked, or on a piece taken away", () => {
    expect(due({ critterId: "clover" })).toEqual([]);
    expect(due({ hooks: [{ ...wired, everyMinutes: 0 }] })).toEqual([]);
    expect(due({ furniture: [] })).toEqual([]);
  });

  it("doesn't ask twice: not while one waits, nor again soon after asking", () => {
    const asked: QueuedTask = {
      id: "t1",
      critterId: "pip",
      title: lookAgainTitle("calendar", today, "cal-1"),
      state: "queued",
      order: 1,
      updatedAtMs: 0,
      ...olderTaskDefaults,
    };

    expect(due({ tasks: [asked] })).toEqual([]);
    expect(due({ tasks: [{ ...asked, state: "done" }] })).toHaveLength(1);
    expect(due({ lastAsked: new Map([["cal-1 today", 12.75 * hour]]) })).toEqual([]);
    expect(due({ lastAsked: new Map([["cal-1 today", 11 * hour]]) })).toHaveLength(1);
  });
});
