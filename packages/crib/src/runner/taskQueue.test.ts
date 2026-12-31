import { describe, expect, it } from "vitest";

import { type AgentStatus, olderTaskDefaults } from "@punktown/models";

import { minuteAt } from "../clock";
import type { NeedKind, NeedLevels } from "../needs/needs";
import { needsAt } from "../needs/needsAt";
import type { QueuedTask, RunningCrib } from "../runningCrib";
import { sampleCrib, sampleMinute } from "../sampleCrib.test-utils";
import { nextOrder, nextTask, onBreak, statusChange, strandedTasks } from "./taskQueue";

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
  updatedAtMs: 0,
  ...olderTaskDefaults,
});

const withTasks = (...tasks: QueuedTask[]): RunningCrib => ({ ...sampleCrib(), tasks });

/**
 * The sample crib with Pip run by an agent in a checkout, its needs as given
 * and topped up otherwise, so it takes its breaks between tasks.
 */
const withAgent = (
  levels: Partial<NeedLevels>,
  tending: NeedKind | null = null,
  status: AgentStatus = "working",
): RunningCrib => {
  const crib = sampleCrib();
  const full = { hunger: 80, energy: 80, fun: 80, social: 80, hygiene: 80, comfort: 80 };
  const [pip, ...rest] = crib.critters;

  return {
    ...crib,
    critters: [
      {
        ...pip,
        home: "checkout",
        status,
        needs: { levels: { ...full, ...levels }, tending, minute: sampleMinute },
      },
      ...rest,
    ],
  };
};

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

  it("passes over a task until the work it waits for is done, and the queue keeps moving", () => {
    const migration = task("migration", "active", 0, "clover");
    const api = { ...task("api", "queued", 1), after: ["migration"] };
    const docs = task("docs", "queued", 2);

    expect(nextTask(withTasks(migration, api, docs), "pip")?.id).toBe("docs");
    expect(nextTask(withTasks({ ...migration, state: "done" }, api, docs), "pip")?.id).toBe("api");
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
      needsAt(bramble.needs, "complete", change!.needs.minute, "anytime").levels,
    );
    expect(statusChange(crib, "nobody", "working", later)).toBeNull();
  });

  it("starts a working critter's break the moment its task ends, if a need is low", () => {
    const crib = withAgent({ hunger: 12 });
    const change = statusChange(crib, "pip", "complete", crib.clock.setAtMs);

    expect(change?.needs.tending).toBe("hunger");
  });

  it("cuts a break short when the critter's agent takes up work again", () => {
    const crib = withAgent({ hunger: 50 }, "hunger");

    expect(statusChange(crib, "pip", "working", crib.clock.setAtMs)?.needs.tending).toBeNull();
  });
});

describe("onBreak", () => {
  it("says what a critter is away seeing to, which holds up its next task", () => {
    const crib = withAgent({ hunger: 50 }, "hunger", "complete");

    expect(onBreak(crib, "pip", crib.clock.setAtMs)).toBe("hunger");
    expect(onBreak(withAgent({}, null, "complete"), "pip", crib.clock.setAtMs)).toBeNull();
  });

  it("holds nothing up while the clock is paused", () => {
    const crib = withAgent({ hunger: 50 }, "hunger", "complete");
    const paused = { ...crib, clock: { ...crib.clock, speed: "pause" as const } };

    expect(onBreak(paused, "pip", crib.clock.setAtMs)).toBeNull();
  });

  it("lets a break end once the need is topped up", () => {
    const crib = withAgent({ hunger: 90 }, "hunger", "complete");
    const anHourOn = crib.clock.setAtMs + 60 * 60 * 1000;

    expect(onBreak(crib, "pip", anHourOn)).toBeNull();
  });
});
