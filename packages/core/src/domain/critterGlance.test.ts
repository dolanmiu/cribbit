import { describe, expect, it } from "vitest";

import {
  currentTask,
  type GlancedTask,
  idleTask,
  statusLabelOf,
  statusToneOf,
} from "./critterGlance";

const task = (overrides: Partial<GlancedTask>): GlancedTask => {
  return { critterId: "pip", title: "A task", state: "queued", order: 0, ...overrides };
};

describe("statusLabelOf", () => {
  it("names the tool its agent is using, until it's back at its desk", () => {
    const errand = { tool: "Google Calendar: List events", over: false };

    expect(statusLabelOf({ status: "working", activity: "thinking", errand })).toBe(errand.tool);
    expect(
      statusLabelOf({ status: "working", activity: "thinking", errand: { ...errand, over: true } }),
    ).toBe("Thinking");
    expect(statusLabelOf({ status: "blocked", activity: null, errand })).toBe("Needs you");
  });

  it("says what a working agent is doing, when it says", () => {
    expect(statusLabelOf({ status: "working", activity: "running" })).toBe("Running a command");
    expect(statusLabelOf({ status: "working", activity: null })).toBe("Working");
  });

  it("names a critter waiting on someone, or done, whatever it last did", () => {
    expect(statusLabelOf({ status: "blocked", activity: "reading" })).toBe("Needs you");
    expect(statusLabelOf({ status: "complete", activity: null })).toBe("Done");
  });

  it("says a critter done with its work has some to look over, once it's done", () => {
    expect(statusLabelOf({ status: "complete", activity: null, toLookOver: true })).toBe(
      "To look over",
    );
    expect(statusLabelOf({ status: "working", activity: null, toLookOver: true })).toBe("Working");
  });

  it("says a critter is managing while its team is at work, in a working critter's colour", () => {
    const waiting = { status: "complete", activity: null, teamAtWork: true } as const;

    expect(statusLabelOf(waiting)).toBe("Managing");
    expect(statusToneOf(waiting)).toBe("working");
    expect(statusToneOf({ ...waiting, toLookOver: true })).toBe("complete");
    expect(statusToneOf({ ...waiting, status: "blocked" })).toBe("blocked");
    expect(statusLabelOf({ ...waiting, toLookOver: true })).toBe("To look over");
    expect(statusLabelOf({ ...waiting, status: "working" })).toBe("Working");
  });
});

describe("statusLabelOf, for an agent gone quiet", () => {
  it("says a working critter whose agent has gone quiet has, whatever it last did", () => {
    expect(statusLabelOf({ status: "working", activity: "running", quietSinceMs: 5 })).toBe(
      "Gone quiet",
    );
    expect(statusLabelOf({ status: "working", activity: "running", quietSinceMs: null })).toBe(
      "Running a command",
    );
    expect(statusLabelOf({ status: "blocked", activity: null, quietSinceMs: 5 })).toBe("Needs you");
  });
});

describe("currentTask", () => {
  it("names work in hand before work waiting, each in queue order", () => {
    const tasks = [
      task({ title: "Later", state: "queued", order: 2 }),
      task({ title: "Next", state: "queued", order: 1 }),
      task({ title: "Stuck", state: "blocked", order: 5 }),
      task({ title: "Someone else's", critterId: "clover", state: "active" }),
    ];

    expect(currentTask(tasks, "pip")).toBe("Stuck");
    expect(currentTask(tasks.slice(0, 2), "pip")).toBe("Next");
  });

  it("falls back to what was last finished, then to nothing at all", () => {
    expect(currentTask([task({ title: "Shipped it", state: "done" })], "pip")).toBe("Shipped it");
    expect(currentTask([], "pip")).toBe(idleTask);
  });
});
