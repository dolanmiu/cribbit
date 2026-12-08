import { describe, expect, it } from "vitest";

import { passMinute, type QueuedTask } from "@cribbit/crib";

import { sampleCritters } from "../critters/sampleCritters";
import { currentTask, householdAt, idleTask } from "./householdAt";
import { sampleCrib } from "./sampleCrib.test-utils";

const task = (overrides: Partial<QueuedTask>): QueuedTask => {
  return {
    id: "t",
    critterId: "pip",
    title: "A task",
    state: "queued",
    order: 0,
    updatedAtMs: 0,
    ...overrides,
  };
};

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
    expect(household[0].needs).toEqual(passMinute(sampleCritters[0].needs, "working", "anytime"));
  });
});
