import { describe, expect, it } from "vitest";

import { sampleCrib } from "../sampleCrib.test-utils";
import { isStuck, jobsAbove, partsAwaited, partsOf } from "./parts";
import { nextTask } from "./taskQueue";
import { finished, part, task } from "./tasks.test-utils";

const ids = (tasks: readonly { readonly id: string }[]) => tasks.map(({ id }) => id);

const session = { id: "session-1", agent: "claude-acp" };

describe("the parts of a job", () => {
  it("are the latest try at each, with what's over first", () => {
    const tasks = [
      part("waiting"),
      part("first", { state: "done" }),
      part("again", { state: "active", followUpOf: "first" }),
      part("done", { state: "done" }),
      part("elsewhere", { partOf: "another" }),
    ];

    expect(ids(partsOf("job", { tasks }))).toEqual(["done", "again", "waiting"]);
    expect(ids(partsAwaited("job", { tasks }))).toEqual(["again", "waiting"]);
  });

  it("aren't waited for once they can never start", () => {
    const tasks = [
      part("failed", { state: "failed" }),
      part("next", { after: ["failed"] }),
      part("last", { after: ["next"] }),
      part("gone", { after: ["taken-back"] }),
      part("fine", { after: ["under-way"] }),
      part("under-way", { state: "active" }),
    ];

    expect(ids(tasks.filter((each) => isStuck(each, { tasks })))).toEqual(["next", "last", "gone"]);
    expect(ids(partsAwaited("job", { tasks }))).toEqual(["under-way", "fine"]);
  });

  it("don't wait for each other in a ring", () => {
    const tasks = [part("a", { after: ["b"] }), part("b", { after: ["a"] })];

    expect(partsAwaited("job", { tasks })).toEqual([]);
  });

  it("go up through each manager's job to what a person asked for", () => {
    const tasks = [task("top"), task("middle", { partOf: "top" }), task("x", { partOf: "x" })];

    expect(ids(jobsAbove(part("a", { partOf: "middle" }), { tasks }))).toEqual(["middle", "top"]);
    expect(ids(jobsAbove(tasks[2], { tasks }))).toEqual(["x"]);
  });
});

describe("nextTask, with a job waiting for its parts", () => {
  const job = task("job", { session, order: 0 });
  const other = task("other", { order: 1 });
  const next = (...tasks: Parameters<typeof partsOf>[1]["tasks"]) =>
    nextTask({ ...sampleCrib(), tasks }, "pip")?.id ?? null;

  it("gets on with other work until every part is in", () => {
    const [a, b] = [part("a", { state: "active" }), part("b", { state: "done" })];

    expect(next(job, other, a, b)).toBe("other");
    expect(next(job, a, b)).toBeNull();
    expect(next(job, other, { ...a, state: "done" }, b)).toBe("job");
    expect(next(job, other, { ...a, state: "failed" }, b)).toBe("job");
  });

  it("goes back to it when someone tells it something, but not once they've stopped it", () => {
    const a = part("a", { state: "active" });
    const message = { id: "m", text: "Leave the gas", by: "sam", atMs: 1 };

    expect(next({ ...job, message }, a)).toBe("job");
    expect(next({ ...job, message, stop: { by: "sam", atMs: 2 } }, a)).toBeNull();
  });

  it("goes back to it when what it shared out is taken back", () => {
    expect(next(job)).toBe("job");
    expect(next(job, finished("elsewhere"))).toBe("job");
  });
});
