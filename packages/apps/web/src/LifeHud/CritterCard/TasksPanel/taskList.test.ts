import { describe, expect, it } from "vitest";

import type { QueuedTask } from "@punktown/crib";
import { olderTaskDefaults } from "@punktown/models";

import { taskList } from "./taskList";

const task = (id: string, state: QueuedTask["state"], order: number, critterId = "pip") => ({
  id,
  critterId,
  title: `Task ${id}`,
  state,
  order,
  updatedAtMs: 0,
  ...olderTaskDefaults,
});

describe("taskList", () => {
  it("adds up what the critter's work has cost so far", () => {
    const spent = { seconds: 1800, tokens: 21_000, cost: { amount: 1.5, currency: "USD" } };
    const list = taskList(
      [
        { ...task("a", "done", 0), spent },
        { ...task("b", "failed", 1), spent: { ...spent, tokens: null, cost: null } },
        { ...task("c", "done", 2, "clover"), spent },
      ],
      "pip",
    );

    expect(list.spent).toBe("2 tasks: 1 h, 21k tokens, and $1.50");
    expect(taskList([task("d", "queued", 0)], "pip").spent).toBeNull();
  });

  it("says which agent a task asked for, if it asked for one", () => {
    const rows = taskList(
      [
        { ...task("a", "queued", 0), agent: "codex" },
        { ...task("b", "queued", 1), agent: "from-a-newer-punktown" },
        task("c", "queued", 2),
      ],
      "pip",
    ).rows;

    expect(rows.map(({ agent }) => agent)).toEqual([
      "With Codex",
      "With from-a-newer-punktown",
      null,
    ]);
  });

  it("says which tasks are questions to look into", () => {
    const rows = taskList(
      [{ ...task("a", "queued", 0), scout: true }, task("b", "queued", 1)],
      "pip",
    ).rows;

    expect(rows.map(({ scout }) => scout)).toEqual([true, false]);
  });

  it("says which tasks open a pull request once they're done", () => {
    const rows = taskList(
      [task("a", "queued", 0), { ...task("b", "queued", 1), pullRequest: true }],
      "pip",
    ).rows;

    expect(rows.map(({ pullRequest }) => pullRequest)).toEqual([false, true]);
  });

  it("says what a task held up by other work is waiting for", () => {
    const list = taskList(
      [
        { ...task("migration", "failed", 0, "clover"), title: "Write the migration" },
        { ...task("tests", "active", 1), title: "Cover it" },
        { ...task("api", "queued", 2), after: ["migration", "tests", "gone"] },
        { ...task("docs", "queued", 3), after: ["tests"] },
        task("free", "queued", 4),
      ],
      "pip",
      [{ id: "clover", name: "Clover" }],
    );

    expect(list.rows.map(({ id, label, after }) => [id, label, after])).toEqual([
      ["tests", "Working", null],
      [
        "api",
        "Held up",
        "After “Write the migration” (Clover), which didn't finish, “Cover it”, and work that was taken back",
      ],
      ["docs", "Held up", "After “Cover it”"],
    ]);
  });

  it("says when work under way is stopping, and once it has stopped", () => {
    const stop = { by: "sam", atMs: 1 };
    const list = taskList(
      [
        { ...task("a", "failed", 0), stop },
        { ...task("b", "active", 1), stop },
        task("c", "queued", 2),
      ],
      "pip",
    );

    expect(list.rows.map(({ label, canStop }) => `${label}:${canStop}`)).toEqual([
      "Stopped:false",
      "Stopping:false",
      "Waiting:false",
    ]);
    expect(list.inHand).toBeNull();
    expect(taskList([task("d", "blocked", 0)], "pip").inHand).toBe("d");
  });

  it("offers to take an agent's finished work back, and says what came of it", () => {
    const report = "Fixed the clock.";
    const finished = (undo: QueuedTask["undo"], state: QueuedTask["state"] = "done") =>
      taskList([{ ...task("a", state, 0), report, undo }], "pip").rows[0];

    expect(finished(null)).toMatchObject({ canUndo: true, undo: null });
    expect(finished(null, "failed")).toMatchObject({ canUndo: true });
    expect(finished({ by: "pip-uid", atMs: 1, said: null })).toMatchObject({
      canUndo: false,
      undo: "Taking its changes back",
    });
    expect(
      finished({ by: "pip-uid", atMs: 1, said: "Put clock.ts back as it was before it." }),
    ).toMatchObject({ canUndo: true, undo: "Put clock.ts back as it was before it." });
    expect(taskList([task("b", "done", 0)], "pip").rows[0].canUndo).toBe(false);
    expect(taskList([{ ...task("c", "active", 0), report }], "pip").rows[0].canUndo).toBe(false);
  });

  it("says accepted work's pull request is being merged, then what came of it", () => {
    const accepted = (merge: QueuedTask["merge"]) =>
      taskList([{ ...task("a", "done", 0), report: "Fixed it.", pullRequest: true, merge }], "pip")
        .rows[0].merge;

    expect(accepted(null)).toBeNull();
    expect(accepted({ by: "pip-uid", atMs: 1, said: null })).toBe("Merging its pull request");
    expect(accepted({ by: "pip-uid", atMs: 1, said: "Merged its pull request: https://x/1" })).toBe(
      "Merged its pull request: https://x/1",
    );
  });

  it("names the critter whose agent asked for work", () => {
    const list = taskList(
      [
        { ...task("a", "queued", 0), queuedBy: "clover" },
        { ...task("b", "queued", 1), queuedBy: "gone" },
        task("c", "queued", 2),
      ],
      "pip",
      [{ id: "clover", name: "Clover" }],
    );

    expect(list.rows.map(({ from }) => from)).toEqual([
      "Clover asked",
      "Another critter asked",
      null,
    ]);
  });

  it("lists the last finished task, the one in hand, then what waits", () => {
    const list = taskList(
      [
        task("c", "queued", 4),
        task("old", "done", 0),
        task("b", "queued", 3),
        task("d", "queued", 5),
        task("last", "failed", 1),
        task("now", "active", 2),
        task("other", "queued", 0, "clover"),
      ],
      "pip",
    );

    expect(list.rows.map(({ id, label }) => `${id}:${label}`)).toEqual([
      "last:Didn't finish",
      "now:Working",
      "b:Waiting",
      "c:Waiting",
    ]);
    expect(list.rows.map(({ canWithdraw }) => canWithdraw)).toEqual([false, false, true, true]);
    expect(list.open).toBe(4);
    expect(list.unlisted).toBe(1);
  });

  it("counts the waiting tasks it has no room to list", () => {
    const list = taskList(
      Array.from({ length: 7 }, (_, order) => task(`t${order}`, "queued", order)),
      "pip",
    );

    expect(list.rows).toHaveLength(3);
    expect(list.open).toBe(7);
    expect(list.unlisted).toBe(4);
  });

  it("is empty for a critter with no tasks", () => {
    expect(taskList([task("a", "queued", 0, "clover")], "pip")).toEqual({
      rows: [],
      open: 0,
      unlisted: 0,
      inHand: null,
      spent: null,
    });
  });
});
