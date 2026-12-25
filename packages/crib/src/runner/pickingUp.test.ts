import { describe, expect, it } from "vitest";

import { sampleCrib } from "../sampleCrib.test-utils";
import { firstTryOf, pickUp } from "./pickingUp";
import { finished, part, task } from "./tasks.test-utils";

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

describe("pickUp, of a job whose parts are in", () => {
  const launch = ["claude-acp"];
  const session = { id: "session-1", agent: "claude-acp" };
  const { critters } = sampleCrib();
  const job = task("job", { title: "Sort the bills out", session });
  const news = (parts: ReturnType<typeof part>[], more: Partial<typeof job> = {}): string => {
    const now = { ...job, ...more };

    return pickUp(now, { critters, tasks: [now, ...parts] }, launch)?.prompt ?? "";
  };

  it("goes on in its own conversation, counting only what it adds to what the job has cost", () => {
    const picked = pickUp(job, { critters, tasks: [job] }, launch, { amount: 2, currency: "USD" });

    expect(picked).toMatchObject({
      sessionId: "session-1",
      spentBefore: { amount: 2, currency: "USD" },
    });
    expect(pickUp(job, { critters, tasks: [job] }, ["codex-acp"])).toBeUndefined();
  });

  it("hears what each part's agent said, and that it's for it to check and finish", () => {
    const prompt = news([
      part("a", { title: "Council tax", state: "done", report: "It's £1,840." }),
      part("b", { title: "Gas", critterId: "clover", state: "failed", report: "No account." }),
    ]);

    expect(prompt).toContain(
      "- “Council tax”, which Bramble has (task_id a): done. It said:\n\nIt's £1,840.",
    );
    expect(prompt).toContain(
      "- “Gas”, which Clover has (task_id b): didn't finish:\n\nNo account.",
    );
    expect(prompt).toContain("Nothing more is coming in.");
    expect(prompt).toContain("send_back");
  });

  it("hears of the latest try at a part alone, and of one that can never start", () => {
    const prompt = news([
      part("a", { title: "Council tax", state: "done", report: "It's £1." }),
      part("a2", { title: "Check that", state: "done", report: "It's £1,840.", followUpOf: "a" }),
      part("b", { title: "Gas", state: "failed", report: "No account." }),
      part("c", { title: "Pay the gas", after: ["b"] }),
    ]);

    expect(prompt).not.toContain("It's £1.");
    expect(prompt).toContain("It's £1,840.");
    expect(prompt).toContain(
      "- “Pay the gas”, which Bramble has (task_id c): can't start, since work it waits for",
    );
  });

  it("hears first what someone said while it waited, with the rest still to come in", () => {
    const prompt = news([part("a", { title: "Council tax", state: "active" }), part("b")], {
      message: { id: "m", text: "Leave the gas, it's paid", by: "sam", atMs: 1 },
    });

    expect(prompt).toMatch(/^Someone in the household says of this job: Leave the gas, it's paid/);
    expect(prompt).toContain("(task_id a): still being worked on.");
    expect(prompt).toContain("(task_id b): not started yet.");
    expect(prompt).toContain("then end your turn: you're woken again once they're all in");
  });

  it("hears that every part was taken back, rather than wait for none", () => {
    expect(news([])).toContain("Every part of the job you shared out has been taken back");
  });

  it("tells a part sent back who sent it, and all they said of what's left", () => {
    const earlier = part("a", { state: "done", report: "It's £1.", session });
    const again = part("a2", {
      title: "Check the amount",
      instructions: "It can't be £1: look at the back of the bill.",
      followUpOf: "a",
    });

    expect(pickUp(again, { critters, tasks: [earlier, again] }, launch)?.prompt).toBe(
      "Pip looked your work over and sent it back. What's left to do: Check the amount\n\n" +
        "It can't be £1: look at the back of the bill.",
    );
  });
});
