import { describe, expect, it } from "vitest";

import { olderTaskDefaults } from "@punktown/models";

import type { QueuedTask } from "../runningCrib";
import { awaitedBy } from "./awaited";

const task = (id: string, more: Partial<QueuedTask> = {}): QueuedTask => ({
  id,
  critterId: "pip",
  title: `Task ${id}`,
  state: "queued",
  order: 0,
  updatedAtMs: 0,
  ...olderTaskDefaults,
  ...more,
});

const waiting = task("api", { after: ["migration", "docs"] });
const awaitedIds = (tasks: QueuedTask[]) =>
  awaitedBy(waiting, { tasks: [waiting, ...tasks] }).map(({ id }) => id);

describe("awaitedBy", () => {
  it("waits for each task it names until that work is done", () => {
    expect(awaitedIds([task("migration", { state: "active" }), task("docs")])).toEqual([
      "migration",
      "docs",
    ]);
    expect(awaitedIds([task("migration", { state: "done" }), task("docs")])).toEqual(["docs"]);
    expect(
      awaitedIds([task("migration", { state: "done" }), task("docs", { state: "done" })]),
    ).toEqual([]);
    expect(awaitedBy(task("free"), { tasks: [] })).toEqual([]);
  });

  it("is held up by work that didn't finish, or was taken back", () => {
    const failed = task("migration", { state: "failed" });

    expect(awaitedBy(waiting, { tasks: [failed, task("docs", { state: "done" })] })).toEqual([
      { id: "migration", latest: failed },
    ]);
    expect(awaitedBy(waiting, { tasks: [task("docs", { state: "done" })] })).toEqual([
      { id: "migration", latest: null },
    ]);
  });

  it("waits for what came of work sent back or tried again, not the try turned down", () => {
    const docs = task("docs", { state: "done" });
    const again = task("migration-2", { followUpOf: "migration" });

    expect(
      awaitedBy(waiting, { tasks: [task("migration", { state: "failed" }), again, docs] }),
    ).toEqual([{ id: "migration", latest: again }]);
    expect(
      awaitedIds([
        task("migration", { state: "done" }),
        task("migration-2", { state: "done", followUpOf: "migration" }),
        docs,
      ]),
    ).toEqual([]);
  });
});
