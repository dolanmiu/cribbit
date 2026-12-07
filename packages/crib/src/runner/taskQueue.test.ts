import { describe, expect, it } from "vitest";

import { minuteAt } from "../clock";
import { needsAt } from "../needs/needsAt";
import type { QueuedTask, RunningCrib } from "../runningCrib";
import { sampleCrib, sampleMinute } from "../sampleCrib.test-utils";
import { nextOrder, nextTask, statusChange, strandedTasks } from "./taskQueue";

const task = (
  id: string,
  state: QueuedTask["state"],
  order: number,
  critterId = "pip",
): QueuedTask => ({
  id,
  critterId,
  title: `Task ${id}`,
  state,
  order,
});

const withTasks = (...tasks: QueuedTask[]): RunningCrib => ({ ...sampleCrib(), tasks });

describe("the task queue", () => {
  it("takes up a critter's first waiting task, by its place in the queue", () => {
    const crib = withTasks(
      task("done", "done", 0),
      task("later", "queued", 5),
      task("sooner", "queued", 2),
      task("theirs", "queued", 1, "clover"),
    );

    expect(nextTask(crib, "pip")?.id).toBe("sooner");
    expect(nextTask(crib, "bramble")).toBeNull();
  });

  it("finds tasks left under way by a runner that stopped, but not the one being worked", () => {
    const crib = withTasks(
      task("cut-short", "active", 0),
      task("asking", "blocked", 1),
      task("mine", "active", 2),
    );

    expect(strandedTasks(crib, "pip", "mine").map(({ id }) => id)).toEqual(["cut-short", "asking"]);
  });

  it("puts a new task after every task the critter has", () => {
    expect(nextOrder(withTasks(task("a", "done", 3), task("b", "queued", 7)), "pip")).toBe(8);
    expect(nextOrder(withTasks(), "pip")).toBe(0);
  });
});

describe("statusChange", () => {
  it("stores the needs as they stand at the change, drained under the old status", () => {
    const crib = sampleCrib();
    const bramble = crib.critters[2];
    const later = crib.clock.setAtMs + 60 * 60 * 1000;
    const change = statusChange(crib, "bramble", "working", later);

    expect(change).toMatchObject({ critterId: "bramble", status: "working" });
    expect(change?.needs.minute).toBe(minuteAt(crib.clock, later));
    expect(change?.needs.minute).toBeGreaterThan(sampleMinute);
    expect(change?.needs.levels).toEqual(
      needsAt(bramble.needs, "complete", change!.needs.minute).levels,
    );
    expect(statusChange(crib, "nobody", "working", later)).toBeNull();
  });
});
