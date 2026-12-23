import { afterEach, describe, expect, it, vi } from "vitest";

import type { StoredSchedule } from "../schedules/schedules";
import { db, firestore, resetFirestore } from "./fakeFirestore.test-utils";
import { createScheduleStore } from "./scheduleStore";

vi.mock(
  "firebase/firestore",
  async () => (await import("./fakeFirestore.test-utils")).firestore.module,
);

afterEach(resetFirestore);

const path = "cribs/crib-1/schedules/pip";
const shift = (minutes: number, task: string) => ({
  days: ["mon"] as const,
  times: [minutes],
  task,
});

describe("createScheduleStore", () => {
  it("follows what's asked and what an agent makes of it, the earliest shift first", async () => {
    const store = createScheduleStore(db);
    const seen: (readonly StoredSchedule[])[] = [];
    const stop = store.watch("crib-1", (schedules) => seen.push(schedules), vi.fn());
    let made = 0;

    await store.change("crib-1", "ada", "pip", {
      kind: "ask",
      id: "ask-1",
      text: "Mondays at 8 and 5",
      timeZone: "Europe/London",
    });
    expect(seen.at(-1)).toMatchObject([
      { critterId: "pip", shifts: [], ask: { text: "Mondays at 8 and 5" }, writtenBy: "ada" },
    ]);

    await store.change("crib-1", "ada", "pip", {
      kind: "settle",
      askId: "ask-1",
      was: [],
      shifts: [shift(1020, "Tidy up"), shift(480, "Plan the week")],
      nowMs: 7,
      newId: () => `shift-${(made += 1)}`,
    });
    expect(seen.at(-1)).toEqual([
      {
        critterId: "pip",
        shifts: [
          { ...shift(480, "Plan the week"), id: "shift-2", startedAtMs: 7 },
          { ...shift(1020, "Tidy up"), id: "shift-1", startedAtMs: 7 },
        ],
        ask: null,
        timeZone: "Europe/London",
        writtenBy: "ada",
      },
    ]);
    stop();
  });

  it("queues a start's task once, whichever runners try", async () => {
    const store = createScheduleStore(db);
    const start = { kind: "start", shiftId: "a", atMs: 100 } as const;
    const task = (id: string) => ({
      id,
      critterId: "pip",
      title: "Tidy up",
      order: 0,
      createdBy: "ada",
    });

    firestore.docs.set(path, {
      shifts: { a: { ...shift(1020, "Tidy up"), startedAtMs: 1 } },
      ask: null,
      timeZone: "UTC",
      writtenBy: "ada",
    });

    expect(await store.start("crib-1", "ada", start, task("t1"))).toBe(true);
    expect(await store.start("crib-1", "ada", start, task("t2"))).toBe(false);
    expect(firestore.docs.get("cribs/crib-1/tasks/t1")).toMatchObject({
      title: "Tidy up",
      state: "queued",
      createdBy: "ada",
    });
    expect(firestore.docs.has("cribs/crib-1/tasks/t2")).toBe(false);
    expect(firestore.docs.get(path)).toMatchObject({ shifts: { a: { startedAtMs: 100 } } });
  });

  it("never builds on a schedule somebody else wrote", async () => {
    const store = createScheduleStore(db);

    firestore.docs.set(path, {
      shifts: { a: { ...shift(1020, "Tidy up"), startedAtMs: 1 } },
      ask: null,
      timeZone: "UTC",
      writtenBy: "ada",
    });

    expect(await store.change("crib-1", "sam", "pip", { kind: "removeShift", shiftId: "a" })).toBe(
      false,
    );
    await store.change("crib-1", "sam", "pip", {
      kind: "ask",
      id: "ask-1",
      text: "Mondays at 9",
      timeZone: "UTC",
    });
    expect(firestore.docs.get(path)).toMatchObject({ shifts: {}, writtenBy: "sam" });
  });
});
