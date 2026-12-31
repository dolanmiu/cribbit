import { describe, expect, it } from "vitest";

import type { StoredConsult } from "@punktown/crib";
import { consultSettings } from "@punktown/models";

import { answerLingerMs, consultSpeech, visitorsAt } from "./consultSpeech";

const nowMs = 1_000_000_000;

const consult = (overrides: Partial<StoredConsult> = {}): StoredConsult => ({
  askId: "ask-1",
  from: "pip",
  to: "bramble",
  question: "When is the boiler due?",
  answer: null,
  over: false,
  askedAtMs: nowMs,
  updatedAtMs: nowMs,
  ...overrides,
});

const answered = consult({ answer: "In\n\nMarch.", over: true });

describe("consultSpeech", () => {
  it("shows the question over whoever asks, and a thought over whoever is answering", () => {
    expect(consultSpeech([consult()], nowMs)).toEqual([
      { critterId: "pip", words: "When is the boiler due?" },
      { critterId: "bramble", words: null },
    ]);
  });

  it("shows the answer over whoever gave it, long enough to read", () => {
    expect(consultSpeech([answered], nowMs)).toEqual([
      { critterId: "bramble", words: "In March." },
    ]);
    expect(consultSpeech([answered], nowMs + answerLingerMs)).toEqual([]);
  });

  it("cuts what's too long for a bubble, and says nothing of what came to nothing", () => {
    const [{ words }] = consultSpeech([consult({ question: "a".repeat(400) })], nowMs);

    expect(words?.length).toBeLessThan(200);
    expect(consultSpeech([consult({ over: true })], nowMs)).toEqual([]);
    expect(consultSpeech([consult()], nowMs + consultSettings.answerWithinSeconds * 1000)).toEqual(
      [],
    );
  });
});

describe("visitorsAt", () => {
  const errand = {
    tool: "Asking Bramble",
    yard: null,
    spot: { x: 0, z: 0 },
    facing: 0,
    seconds: 2,
    over: false,
    problem: null,
  };
  const there = { id: "pip", errand, workingAt: null };
  const bramblesVisitor = new Map([["bramble", "pip"]]);

  it("says who is at whose desk, until they walk off with their answer", () => {
    expect(visitorsAt([consult()], [there], nowMs)).toEqual(bramblesVisitor);
    expect(visitorsAt([answered], [there], nowMs)).toEqual(bramblesVisitor);
    expect(visitorsAt([answered], [{ ...there, errand: null }], nowMs)).toEqual(new Map());
  });

  it("lets a critter go once its visitor is off using something else", () => {
    const atTheBoard = { ...there, workingAt: "board-1" };
    const atTheShelf = { ...there, errand: { ...errand, yard: "bookshelf" as const } };

    expect(visitorsAt([answered], [atTheBoard], nowMs)).toEqual(new Map());
    expect(visitorsAt([answered], [atTheShelf], nowMs)).toEqual(new Map());
  });
});
