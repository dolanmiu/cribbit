import { describe, expect, it } from "vitest";

import { limits, olderTaskDefaults } from "@cribbit/models";

import type { QueuedTask } from "../runningCrib";
import { sampleCrib } from "../sampleCrib.test-utils";
import {
  awaitsReview,
  firstOrder,
  firstTryOf,
  mergesWhenAccepted,
  promptFor,
  reportOf,
  stoppedReport,
  workToReview,
} from "./reviews";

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

const finished = (id: string, more: Partial<QueuedTask> = {}): QueuedTask =>
  task(id, { state: "done", report: "Done it.", ...more });

describe("awaitsReview", () => {
  it("asks for a look at work that ended with something said and nobody's verdict", () => {
    expect(awaitsReview(finished("a"))).toBe(true);
    expect(awaitsReview(finished("b", { state: "failed" }))).toBe(true);
  });

  it("doesn't ask of work under way, work nobody said anything of, or work looked over", () => {
    expect(awaitsReview(task("a", { state: "active", report: "Halfway." }))).toBe(false);
    expect(awaitsReview(finished("b", { report: null }))).toBe(false);
    expect(
      awaitsReview(finished("c", { review: { verdict: "accepted", by: "sam", atMs: 1 } })),
    ).toBe(false);
  });

  it("doesn't ask about work someone stopped, since they've already decided", () => {
    const stopped = finished("a", {
      state: "failed",
      report: stoppedReport("Halfway through the clock."),
      stop: { by: "sam", atMs: 1 },
    });

    expect(awaitsReview(stopped)).toBe(false);
    expect(stopped.report).toBe(
      "Stopped before it finished, so its changes may be half made. Its agent had said:\n\nHalfway through the clock.",
    );
  });
});

describe("workToReview", () => {
  it("lists a critter's work to look over, the earliest finished first", () => {
    const tasks = [
      finished("later", { updatedAtMs: 20 }),
      finished("theirs", { critterId: "clover" }),
      finished("sooner", { updatedAtMs: 10 }),
    ];

    expect(workToReview(tasks, "pip").map(({ id }) => id)).toEqual(["sooner", "later"]);
  });
});

describe("mergesWhenAccepted", () => {
  it("merges only a pull request's finished work, in a crib that merges accepted work", () => {
    const merging = { mergeOnAccept: true };

    expect(mergesWhenAccepted(merging, finished("pr", { pullRequest: true }))).toBe(true);
    expect(
      mergesWhenAccepted({ mergeOnAccept: false }, finished("pr", { pullRequest: true })),
    ).toBe(false);
    expect(mergesWhenAccepted(merging, finished("here"))).toBe(false);
    expect(
      mergesWhenAccepted(merging, finished("stopped", { state: "failed", pullRequest: true })),
    ).toBe(false);
  });
});

describe("firstOrder", () => {
  it("puts work sent back ahead of everything still waiting", () => {
    const crib = {
      ...sampleCrib(),
      tasks: [
        finished("old", { order: 0 }),
        task("next", { order: 4 }),
        task("after", { order: 7 }),
      ],
    };

    expect(firstOrder(crib, "pip")).toBe(3);
    expect(firstOrder({ ...crib, tasks: [finished("old", { order: 2 })] }, "pip")).toBe(3);
  });
});

describe("reportOf", () => {
  it("keeps everything the agent said as it finished, cut to fit", () => {
    expect(reportOf({ ok: true, summary: "…passes.", said: "It passes." })).toBe("It passes.");
    expect(reportOf({ ok: true, summary: "Done." })).toBe("Done.");

    const long = reportOf({ ok: true, summary: "", said: "a".repeat(limits.report + 10) });

    expect(long).toHaveLength(limits.report);
    expect(long.endsWith("…")).toBe(true);
  });

  it("says why work stopped when it didn't finish", () => {
    expect(reportOf({ ok: false, summary: "Stopped before it finished." })).toBe(
      "Stopped before it finished.",
    );
  });
});

describe("promptFor", () => {
  it("asks for new work in its own words, then to read and keep what its critter remembers", () => {
    expect(promptFor(task("a", { title: "Fix the flaky test" }), { tasks: [], critters: [] })).toBe(
      "Fix the flaky test\n\nBefore you start, read what you remember from earlier tasks with " +
        "read_memory. Before you end, if you learned something a later task would want to know, " +
        "keep it with write_memory.",
    );
  });

  it("says it can ask the others, where another critter has an agent to answer", () => {
    const { critters, tasks } = sampleCrib();
    const housing = (homes: Record<string, string>) => ({
      tasks,
      critters: critters.map((critter) => ({ ...critter, home: homes[critter.id] ?? null })),
    });
    const mine = task("a", { critterId: "pip" });

    expect(promptFor(mine, housing({ pip: "h1", bramble: "h2" }))).toMatch(/ask_critter asks one/);
    expect(promptFor(mine, housing({ pip: "h1" }))).not.toMatch(/ask_critter/);
  });

  it("tells the agent which critter's agent queued work for it", () => {
    const crib = sampleCrib();
    const [pip] = crib.critters;
    const asked = task("a", { title: "Add the API route", queuedBy: pip.id });

    expect(promptFor(asked, crib)).toMatch(
      new RegExp(
        `^${pip.name}, another critter's agent in this Cribbit household, queued this task for you: Add the API route\n\n`,
      ),
    );
  });

  it("tells a follow-up's agent what the earlier work was, what came of it, and what's left", () => {
    const earlier = finished("a", {
      title: "Fix the flaky test",
      state: "failed",
      report: "Ran out of room.",
    });
    const prompt = promptFor(task("b", { title: "Try a smaller fix", followUpOf: "a" }), {
      tasks: [earlier],
      critters: [],
    });

    expect(prompt).toContain("The earlier task was: Fix the flaky test");
    expect(prompt).toContain("It didn't finish:\n\nRan out of room.");
    expect(prompt).toContain("Look at what it left before you start");
    expect(prompt).toContain("What's left to do: Try a smaller fix");
  });

  it("asks a follow-up of finished work to carry on, with nothing to look for first", () => {
    const prompt = promptFor(task("b", { title: "Cover the timer too", followUpOf: "a" }), {
      tasks: [finished("a", { title: "Fix the flaky test", report: "Fixed the race." })],
      critters: [],
    });

    expect(prompt).toContain("When it finished, its agent said:\n\nFixed the race.");
    expect(prompt).not.toContain("Look at what it left");
  });

  it("passes on a message the earlier work's agent never heard", () => {
    const earlier = finished("a", {
      state: "failed",
      report: "Cut short.",
      message: { id: "m1", text: "Use the fake clock", by: "sam", atMs: 5 },
    });
    const prompt = promptFor(task("b", { title: "Fix the flaky test", followUpOf: "a" }), {
      tasks: [earlier],
      critters: [],
    });

    expect(prompt).toContain(
      "Someone also told its agent this, which it never heard: Use the fake clock",
    );
  });
});

describe("firstTryOf", () => {
  it("goes back along the work a follow-up takes up again to its first try", () => {
    const tasks = [
      finished("a", { state: "failed" }),
      finished("b", { followUpOf: "a" }),
      task("c", { followUpOf: "b" }),
    ];

    expect(firstTryOf(tasks[2], { tasks }).id).toBe("a");
    expect(firstTryOf(tasks[0], { tasks }).id).toBe("a");
  });

  it("stops at the earliest try the crib still has, and never goes round in a loop", () => {
    const gone = task("c", { followUpOf: "long-gone" });
    const looped = [task("x", { followUpOf: "y" }), task("y", { followUpOf: "x" })];

    expect(firstTryOf(gone, { tasks: [gone] }).id).toBe("c");
    expect(firstTryOf(looped[0], { tasks: looped }).id).toBe("y");
  });
});
