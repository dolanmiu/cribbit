import { describe, expect, it } from "vitest";

import { consultSettings } from "@cribbit/models";

import type { Sheet } from "../furniture/sheets";
import type { QueuedTask, RunningCrib } from "../runningCrib";
import { sampleCrib } from "../sampleCrib.test-utils";
import { answerFrom, askedOf, consultPrompt, isWaitedOn, type StoredConsult } from "./consults";
import { memoryNoteId } from "./memoryNote";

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

/** The sample crib with a filing cabinet, where Bramble has finished `done`, oldest first. */
const cribWith = (done: readonly Partial<QueuedTask>[] = [], critterId = "bramble") => ({
  ...crib,
  furniture: [
    { id: "cabinet", kind: "filing-cabinet", at: { x: 0, z: 4 }, rotation: 0 },
  ] satisfies RunningCrib["furniture"],
  tasks: done.map((task, index) => ({
    ...crib.tasks[0],
    id: `t${index}`,
    critterId,
    state: "done" as const,
    updatedAtMs: index,
    ...task,
  })),
});

const memory = (more: Partial<Sheet> = {}): Sheet => ({
  id: memoryNoteId("bramble"),
  furnitureId: "cabinet",
  title: "Bramble's memory",
  text: "The boiler is serviced every March.",
  keptIn: null,
  critterId: "bramble",
  writtenAtMs: 1,
  ...more,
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
    const prompt = consultPrompt(cribWith(done), consult(), [memory()]);

    expect(prompt).toMatch(/^You're Bramble,.* Pip, another critter's agent, has walked over/);
    expect(prompt).toContain("When is the boiler due its service?");
    expect(prompt).toContain("The boiler is serviced every March.");
    expect(prompt).toContain("- Book the plumber\n- Pay the gas bill: Paid £42.");
  });

  it("leaves out everyone else's work and memory, and what stands in no cabinet", () => {
    const others = cribWith([{ title: "Plan a surprise party" }], "pip");
    const prompt = consultPrompt(others, consult(), [
      memory({ id: memoryNoteId("pip"), text: "Pip's own memory." }),
      memory({ furnitureId: "sold" }),
      memory({ id: "note-1", text: "The household's passwords." }),
    ]);

    expect(prompt).toContain("You haven't finished any work yet.");
    expect(prompt).toContain("You don't remember anything from earlier tasks.");
    expect(prompt).not.toMatch(/surprise party|Pip's own|passwords|every March/);
  });
});
