import { describe, expect, it } from "vitest";

import { olderTaskDefaults, type TaskSpend } from "@punktown/models";

import type { QueuedTask } from "../runningCrib";
import { spendOf, spendWords, totalWords } from "./spend";

const finished = (id: string, critterId: string, spent: TaskSpend | null): QueuedTask => ({
  id,
  critterId,
  title: `Task ${id}`,
  state: "done",
  order: 0,
  updatedAtMs: 0,
  ...olderTaskDefaults,
  spent,
});

describe("spendWords", () => {
  it("says how long the work took, and its tokens and cost where the agent said", () => {
    expect(spendWords({ seconds: 20, tokens: null, cost: null })).toBe("under a minute");
    expect(spendWords({ seconds: 720, tokens: 830, cost: null })).toBe("12 min and 830 tokens");
    expect(
      spendWords({ seconds: 5400, tokens: 48_400, cost: { amount: 0.84, currency: "USD" } }),
    ).toBe("1 h 30 min, 48k tokens, and $0.84");
    expect(spendWords({ seconds: 7200, tokens: 4210, cost: null })).toBe("2 h and 4.2k tokens");
    expect(
      spendWords({ seconds: 60, tokens: 1_250_000, cost: { amount: 12, currency: "credits" } }),
    ).toBe("1 min, 1.3M tokens, and 12 credits");
  });
});

describe("spendOf", () => {
  it("adds up what a critter's work has cost, keeping each currency apart", () => {
    const tasks = [
      finished("a", "pip", { seconds: 600, tokens: 1000, cost: { amount: 0.5, currency: "USD" } }),
      finished("b", "pip", {
        seconds: 1200,
        tokens: null,
        cost: { amount: 0.25, currency: "USD" },
      }),
      finished("c", "pip", { seconds: 60, tokens: 500, cost: { amount: 3, currency: "credits" } }),
      finished("d", "pip", null),
      finished("e", "fern", { seconds: 999, tokens: 999, cost: null }),
    ];
    const total = spendOf(tasks, "pip");

    expect(total).toEqual({
      count: 3,
      seconds: 1860,
      tokens: 1500,
      costs: [
        { amount: 0.75, currency: "USD" },
        { amount: 3, currency: "credits" },
      ],
    });
    expect(totalWords(total)).toBe("3 tasks: 31 min, 1.5k tokens, $0.75, and 3 credits");
    expect(spendOf(tasks, "nobody")).toEqual({ count: 0, seconds: 0, tokens: null, costs: [] });
  });
});
