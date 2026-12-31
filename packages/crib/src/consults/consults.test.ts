import { describe, expect, it } from "vitest";

import { consultSettings } from "@punktown/models";

import type { QueuedTask } from "../runningCrib";
import { sampleCrib } from "../sampleCrib.test-utils";
import { answerFrom, askedOf, consultPrompt, isWaitedOn, type StoredConsult } from "./consults";

const nowMs = 1_000_000_000;

const consult = (more: Partial<StoredConsult> = {}): StoredConsult => ({
  askId: "ask-1",
  from: "pip",
  to: "bramble",
  question: "When is the boiler due its service?",
  answer: null,
  over: false,
  askedAtMs: nowMs,
  updatedAtMs: nowMs,
  ...more,
});

const crib = sampleCrib();

/** The sample crib, where Bramble has finished `done`, oldest first. */
const cribWith = (done: readonly Partial<QueuedTask>[] = [], critterId = "bramble") => ({
  ...crib,
  tasks: done.map((task, index) => ({
    ...crib.tasks[0],
    id: `t${index}`,
    critterId,
    state: "done" as const,
    updatedAtMs: index,
    ...task,
  })),
});

describe("isWaitedOn", () => {
  it("is until it's answered, or whoever asked would have given up", () => {
    const tooLongMs = consultSettings.answerWithinSeconds * 1000;

    expect(isWaitedOn(consult(), nowMs)).toBe(true);
    expect(isWaitedOn(consult({ over: true }), nowMs)).toBe(false);
    expect(isWaitedOn(consult(), nowMs + tooLongMs)).toBe(false);
  });
});

describe("askedOf", () => {
  it("gives what a critter has yet to answer, whoever asked first ahead", () => {
    const consults = [
      consult({ askId: "later", from: "clover", askedAtMs: nowMs - 1000 }),
      consult({ askId: "first", from: "pip", askedAtMs: nowMs - 2000 }),
      consult({ askId: "over", from: "fern", over: true }),
      consult({ askId: "elsewhere", from: "moss", to: "clover" }),
    ];

    expect(askedOf(consults, "bramble", nowMs).map(({ askId }) => askId)).toEqual([
      "first",
      "later",
    ]);
  });
});

describe("answerFrom", () => {
  it("tidies what an agent said, cuts it to length, and is nothing when it said nothing", () => {
    expect(answerFrom("  In March. \n")).toBe("In March.");
    expect(answerFrom("a".repeat(5000))?.length).toBe(consultSettings.answerLength);
    expect(answerFrom(" \n ")).toBeNull();
  });
});

describe("consultPrompt", () => {
  it("asks as the neighbour, with what the critter remembers and did lately to go by", () => {
    const done = [
      { title: "Pay the gas bill", report: "Paid £42." },
      { title: "Book the plumber", report: null },
    ];
    const prompt = consultPrompt(cribWith(done), consult(), "The boiler is serviced every March.");

    expect(prompt).toMatch(/^You're Bramble,.* Pip, another critter's agent, has walked over/);
    expect(prompt).toContain("When is the boiler due its service?");
    expect(prompt).toContain("The boiler is serviced every March.");
    expect(prompt).toContain("- Book the plumber\n- Pay the gas bill: Paid £42.");
  });

  it("says what part of its work the asker is at, when it gave them one", () => {
    const { tasks } = crib;
    const job = { ...tasks[0], id: "job", critterId: "bramble", title: "Sort the bills out" };
    const part = {
      ...tasks[0],
      critterId: "pip",
      state: "active" as const,
      title: "Read the meter",
      instructions: "All five digits.",
      queuedBy: "bramble",
      partOf: "job",
    };
    const prompt = consultPrompt({ ...crib, tasks: [job, part] }, consult(), null);

    expect(prompt).toContain(
      "a part of your work you gave them: Read the meter\n\nAll five digits.",
    );
    expect(prompt).toContain("It's a part of this job of yours: Sort the bills out");
    expect(
      consultPrompt({ ...crib, tasks: [job, { ...part, partOf: null }] }, consult(), null),
    ).not.toContain("They work for you");
  });

  it("leaves out everyone else's work, and says so when there's nothing to go by", () => {
    const others = cribWith([{ title: "Plan a surprise party" }], "pip");
    const prompt = consultPrompt(others, consult(), null);

    expect(prompt).toContain("You haven't finished any work yet.");
    expect(prompt).toContain("You don't remember anything from earlier tasks.");
    expect(prompt).not.toContain("surprise party");
  });
});
