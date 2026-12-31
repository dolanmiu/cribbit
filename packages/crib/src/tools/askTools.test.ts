// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import { consultSettings } from "@punktown/models";

import type { StoredConsult } from "../consults/consults";
import type { HouseholdCritter, NewConsult } from "../firestore";
import { sampleRunner } from "../sampleCrib.test-utils";
import {
  boardsInMemory,
  connectAgent,
  errandsAtOnce,
  hiresInMemory,
  memoriesInMemory,
  sheetsInMemory,
  taskWritesSeen,
} from "./agentClient.test-utils";
import { createCribTools } from "./cribTools";

const critter = (id: string, home: string | null = `${id}-home`): HouseholdCritter => ({
  id,
  name: id === "fern" ? "Fern" : id,
  species: "frog",
  home,
  status: "complete",
});

/**
 * Pip's tools in a household where Fern is run by a terminal, Moss by one
 * that has closed and Clover by none that has an agent. `reply` is what comes
 * back of each question; left out, nobody ever answers.
 */
const connect = async (reply?: (consult: NewConsult) => string | null, walks = true) => {
  const { errands, went, problems } = errandsAtOnce();
  const asked: NewConsult[] = [];
  let stored: readonly StoredConsult[] = [];
  let report: (consults: readonly StoredConsult[]) => void = () => {};
  const giveUp = vi.fn(async () => {});
  let made = 0;
  const { request, call } = await connectAgent(
    createCribTools({
      cribId: "crib-1",
      critterId: "pip",
      uid: "uid-1",
      store: { read: vi.fn(async () => ({ furniture: [], hooks: [] })), setHook: vi.fn() },
      keepsakes: { read: vi.fn(), leave: vi.fn(), taskInHand: vi.fn() },
      boards: boardsInMemory(),
      sheets: sheetsInMemory(),
      memories: memoriesInMemory(),
      household: {
        read: async () => ({
          critters: [critter("pip"), critter("fern"), critter("moss"), critter("clover", null)],
          tasks: [],
          briefs: [],
          hires: [],
          runners: [
            sampleRunner({ id: "ferns" }),
            sampleRunner({ id: "mosses", heartbeatAtMs: Date.now() - 3_600_000 }),
          ],
          holders: new Map([
            ["fern", "ferns"],
            ["moss", "mosses"],
          ]),
        }),
      },
      hires: hiresInMemory(),
      tasks: taskWritesSeen(),
      consults: {
        giveUp,
        watch: (_cribId, onChange) => {
          report = onChange;
          onChange(stored);
          return () => {};
        },
        ask: async (_cribId, _uid, consult) => {
          // It's only put once the critter is there to put it.
          expect(went.at(-1)).toMatchObject({ to: { critterId: consult.to } });
          asked.push(consult);
          stored = [
            {
              ...consult,
              answer: reply?.(consult) ?? null,
              over: reply !== undefined,
              askedAtMs: Date.now(),
              updatedAtMs: Date.now(),
            },
          ];
          report(stored);
        },
      },
      newId: () => `ask-${(made += 1)}`,
      ...(walks ? { errands } : {}),
    }),
  );
  const ask = (critter_id: string, question = "When is the boiler due?") =>
    call("ask_critter", { critter_id, question });

  return { ask, asked, went, problems, giveUp, request };
};

afterEach(() => void vi.useRealTimers());

describe("ask_critter", () => {
  it("walks over to the critter, asks it, and gives back what it says", async () => {
    const { ask, asked, went } = await connect(() => "In March.");
    const { content, isError } = await ask("fern", "  When is the boiler due?  ");

    expect(isError).toBeFalsy();
    expect(content[0].text).toBe("Fern says:\n\nIn March.");
    expect(went).toEqual([{ tool: "Ask another critter something", to: { critterId: "fern" } }]);
    expect(asked).toEqual([
      { askId: "ask-1", from: "pip", to: "fern", question: "When is the boiler due?" },
    ]);
  });

  it("says so when it can't answer, for the critter to say over its head too", async () => {
    const { ask, problems } = await connect(() => null);
    const { content, isError } = await ask("fern");

    expect(isError).toBe(true);
    expect(content[0].text).toMatch(/^Fern couldn't answer\..*queue_task/);
    expect(problems).toEqual([content[0].text]);
  });

  it("gives up on one that never answers", async () => {
    vi.useFakeTimers();

    const { ask, giveUp } = await connect();
    const asking = ask("fern");

    await vi.advanceTimersByTimeAsync(consultSettings.answerWithinSeconds * 1000 - 100);
    expect(giveUp).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(200);

    expect((await asking).content[0].text).toMatch(/^Fern didn't answer within 3 minutes\./);
    expect(giveUp).toHaveBeenCalledWith("crib-1", "pip");
  });

  it("doesn't walk over to a critter that couldn't answer, and says why", async () => {
    const { ask, went } = await connect(() => "Hello.");
    const why = async (...given: Parameters<typeof ask>) => {
      const { content, isError } = await ask(...given);

      expect(isError).toBe(true);
      return content[0].text;
    };

    expect(await why("moss")).toMatch(/^moss is asleep/);
    expect(await why("clover")).toMatch(/^clover has no agent/);
    expect(await why("nobody")).toMatch(/^No critter has the id nobody/);
    expect(await why("pip")).toMatch(/^That's you/);
    expect(await why("fern", "  ")).toMatch(/^Ask in 1 to/);
    expect(await why("fern", "a".repeat(consultSettings.questionLength + 1))).toMatch(/^Ask in 1/);
    expect(went).toEqual([]);
  });

  it("asks only so much for one agent, since each answer costs somebody tokens", async () => {
    const { ask, asked } = await connect(() => "Yes.");

    for (let count = 0; count < consultSettings.askedByOneAgent; count += 1) {
      await ask("fern");
    }

    expect((await ask("fern")).content[0].text).toMatch(/^You've asked 10 questions already/);
    expect(asked).toHaveLength(consultSettings.askedByOneAgent);
  });

  it("isn't there for an agent with no critter to walk over", async () => {
    const named = async (walks: boolean) => {
      const { request } = await connect(undefined, walks);
      const { result } = await request("tools/list", {});

      return result.tools?.map(({ name }) => name) ?? [];
    };

    expect(await named(true)).toContain("ask_critter");
    expect(await named(false)).not.toContain("ask_critter");
  });
});
