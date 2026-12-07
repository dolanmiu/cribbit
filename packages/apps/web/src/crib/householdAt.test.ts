import { describe, expect, it } from "vitest";

import { passMinute } from "../critters/needs/passMinute";
import { sampleCritters } from "../critters/sampleCritters";
import type { QueuedTask } from "./cribSnapshot";
import { currentTask, householdAt, idleTask, minuteAt, needsAt } from "./householdAt";
import { sampleCrib } from "./sampleCrib.test-utils";

const setAtMs = 1_000_000;

function task(overrides: Partial<QueuedTask>): QueuedTask {
  return { id: "t", critterId: "pip", title: "A task", state: "queued", order: 0, ...overrides };
}

describe("minuteAt", () => {
  it("runs the shared clock on from when it was set, at its speed", () => {
    expect(minuteAt({ minute: 600, speed: "play", setAtMs }, setAtMs + 2_500)).toBe(602);
    expect(minuteAt({ minute: 600, speed: "fast", setAtMs }, setAtMs + 2_500)).toBe(610);
  });

  it("holds a paused clock, and never runs one backwards", () => {
    expect(minuteAt({ minute: 600, speed: "pause", setAtMs }, setAtMs + 60_000)).toBe(600);
    expect(minuteAt({ minute: 600, speed: "play", setAtMs }, setAtMs - 5_000)).toBe(600);
  });
});

describe("needsAt", () => {
  it("lives through every minute since the needs were stored", () => {
    const [pip] = sampleCritters;
    const twoMinutesOn = passMinute(passMinute(pip.needs, pip.status), pip.status);

    expect(needsAt({ ...pip.needs, minute: 100 }, pip.status, 102)).toEqual(twoMinutesOn);
    expect(needsAt({ ...pip.needs, minute: 100 }, pip.status, 100)).toEqual(pip.needs);
  });
});

describe("currentTask", () => {
  it("names work in hand before work waiting, each in queue order", () => {
    const tasks = [
      task({ id: "a", title: "Later", state: "queued", order: 2 }),
      task({ id: "b", title: "Next", state: "queued", order: 1 }),
      task({ id: "c", title: "Stuck", state: "blocked", order: 5 }),
      task({ id: "d", title: "Someone else's", critterId: "clover", state: "active" }),
    ];

    expect(currentTask(tasks, "pip")).toBe("Stuck");
    expect(currentTask(tasks.slice(0, 2), "pip")).toBe("Next");
  });

  it("falls back to what was last finished, then to nothing at all", () => {
    expect(currentTask([task({ title: "Shipped it", state: "done" })], "pip")).toBe("Shipped it");
    expect(currentTask([], "pip")).toBe(idleTask);
  });
});

describe("householdAt", () => {
  it("gives every stored critter its task and its needs at the minute", () => {
    const crib = sampleCrib();
    const household = householdAt(crib, crib.critters[0].needs.minute + 1);

    expect(household.map(({ name, task }) => ({ name, task }))).toEqual(
      sampleCritters.map(({ name, task }) => ({ name, task })),
    );
    expect(household[0].needs).toEqual(passMinute(sampleCritters[0].needs, "working"));
  });
});
