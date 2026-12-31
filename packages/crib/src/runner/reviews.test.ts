import { describe, expect, it } from "vitest";

import { limits } from "@punktown/models";

import { sampleCrib } from "../sampleCrib.test-utils";
import {
  awaitsReview,
  firstOrder,
  mergesWhenAccepted,
  reportOf,
  stoppedReport,
  workToReview,
} from "./reviews";
import { finished, part, task } from "./tasks.test-utils";

/** No other work in the crib. */
const alone = { tasks: [] };

describe("awaitsReview", () => {
  it("asks for a look at work that ended with something said and nobody's verdict", () => {
    expect(awaitsReview(finished("a"), alone)).toBe(true);
    expect(awaitsReview(finished("b", { state: "failed" }), alone)).toBe(true);
  });

  it("doesn't ask of work under way, work nobody said anything of, or work looked over", () => {
    expect(awaitsReview(task("a", { state: "active", report: "Halfway." }), alone)).toBe(false);
    expect(awaitsReview(finished("b", { report: null }), alone)).toBe(false);
    expect(
      awaitsReview(finished("c", { review: { verdict: "accepted", by: "sam", atMs: 1 } }), alone),
    ).toBe(false);
  });

  it("doesn't ask about work someone stopped, since they've already decided", () => {
    const stopped = finished("a", {
      state: "failed",
      report: stoppedReport("Halfway through the clock."),
      stop: { by: "sam", atMs: 1 },
    });

    expect(awaitsReview(stopped, alone)).toBe(false);
    expect(stopped.report).toBe(
      "Stopped before it finished, so its changes may be half made. Its agent had said:\n\nHalfway through the clock.",
    );
  });
});

describe("awaitsReview, of a part of a manager's job", () => {
  const report = { state: "done", report: "It's £1,840." } as const;

  it("leaves it to the manager, and people hear of the whole job", () => {
    const done = part("a", { ...report, updatedAtMs: 5 });
    const pullRequest = part("b", { ...report, pullRequest: true, updatedAtMs: 5 });
    const underWay = { tasks: [task("job", { state: "active", updatedAtMs: 1 })] };
    const over = { tasks: [finished("job", { updatedAtMs: 9 })] };

    expect(awaitsReview(done, underWay)).toBe(false);
    expect(awaitsReview(pullRequest, underWay)).toBe(false);
    expect(awaitsReview(done, over)).toBe(false);
  });

  it("asks a person once the job's over, of a pull request, or of a part that came in too late", () => {
    const over = { tasks: [finished("job", { updatedAtMs: 9 })] };

    expect(awaitsReview(part("a", { ...report, pullRequest: true, updatedAtMs: 5 }), over)).toBe(
      true,
    );
    expect(awaitsReview(part("b", { ...report, updatedAtMs: 12 }), over)).toBe(true);
    expect(awaitsReview(part("c", report), { tasks: [] })).toBe(true);
  });

  it("waits for what a person asked for, however far down the part is", () => {
    const middle = finished("middle", { partOf: "job", updatedAtMs: 6 });
    const deep = part("deep", { ...report, partOf: "middle", pullRequest: true, updatedAtMs: 5 });

    expect(awaitsReview(deep, { tasks: [middle, task("job", { state: "queued" })] })).toBe(false);
    expect(awaitsReview(deep, { tasks: [middle, finished("job", { updatedAtMs: 9 })] })).toBe(true);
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
