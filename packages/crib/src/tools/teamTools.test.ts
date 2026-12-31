// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

import type { HireAnswer } from "@punktown/models";

import type { HouseholdCritter } from "../firestore";
import type { StoredHire } from "../hires/hires";
import { sampleHire } from "../hires/hires.test-utils";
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

const critter = (id: string, name: string, home: string | null = `${id}-home`) =>
  ({ id, name, species: "frog", home, status: "complete" }) as const satisfies HouseholdCritter;

/** Pip's tools in a household where Fern is awake, Moss asleep and Clover has no agent. */
const connect = async (
  start: readonly StoredHire[] = [],
  decides: (hire: StoredHire) => HireAnswer | null = () => null,
) => {
  const hires = hiresInMemory(start, decides);
  const { errands, went } = errandsAtOnce();
  const { call } = await connectAgent(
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
          critters: [
            critter("pip", "Pip"),
            critter("fern", "Fern"),
            critter("moss", "Moss"),
            critter("clover", "Clover", null),
          ],
          tasks: [],
          briefs: [],
          hires: hires.held.hires,
          runners: [sampleRunner({ id: "ferns" })],
          holders: new Map([["fern", "ferns"]]),
        }),
      },
      tasks: taskWritesSeen(),
      hires,
      newId: () => "offer-1",
      errands,
    }),
  );
  const ask = async (tool: string, args: Record<string, unknown> = {}) => {
    const { content, isError = false } = await call(tool, args);

    return { text: content[0].text, isError };
  };

  return { ask, held: hires.held, went };
};

describe("offer_job", () => {
  it("walks over, offers it as the manager, and says what the other made of it", async () => {
    const { ask, held, went } = await connect([], () => ({ agrees: true, why: "I love sums." }));

    expect(await ask("offer_job", { critter_id: "fern", job: " Look after the bills. " })).toEqual({
      text: "Fern works for you now. It said: I love sums.",
      isError: false,
    });
    expect(went.at(-1)).toEqual({ tool: "Offer another critter a job", to: { critterId: "fern" } });
    expect(held.hires).toEqual([
      expect.objectContaining({
        manager: "pip",
        hired: "fern",
        job: "Look after the bills.",
        managerAnswer: { agrees: true, why: "I made the offer." },
      }),
    ]);

    const listed = JSON.parse((await ask("list_critters")).text) as readonly {
      readonly critter_id: string;
    }[];

    expect(listed).toEqual([
      expect.objectContaining({
        critter_id: "pip",
        manages: [{ critter_id: "fern", job: "Look after the bills." }],
        works_for: [],
      }),
      expect.objectContaining({
        critter_id: "fern",
        manages: [],
        works_for: [{ critter_id: "pip", job: "Look after the bills." }],
      }),
      expect.anything(),
      expect.anything(),
    ]);
  });

  it("takes no for an answer", async () => {
    const { ask } = await connect([], () => ({ agrees: false, why: "I've enough on." }));

    expect((await ask("offer_job", { critter_id: "fern", job: "Do it all." })).text).toBe(
      "Fern turned the job down. It said: I've enough on.",
    );
  });

  it("leaves the offer standing for one that's asleep", async () => {
    const { ask, held } = await connect();

    expect((await ask("offer_job", { critter_id: "moss", job: "Shop." })).text).toMatch(
      /Moss is asleep.*The offer stands/,
    );
    expect(held.hires).toEqual([expect.objectContaining({ hired: "moss", hiredAnswer: null })]);
  });

  it("offers nothing that couldn't stand", async () => {
    const { ask, held, went } = await connect([sampleHire("fern", "pip")]);

    expect(await ask("offer_job", { critter_id: "clover", job: "Shop." })).toEqual({
      text: "Clover has no agent, so it can't agree to anything.",
      isError: true,
    });
    expect((await ask("offer_job", { critter_id: "fern", job: "Shop." })).text).toBe(
      "Pip works under Fern, so it can't manage it too.",
    );
    expect((await ask("offer_job", { critter_id: "moss", job: "  " })).isError).toBe(true);
    expect(held.hires).toHaveLength(1);
    expect(went).toEqual([]);
  });
});

describe("end_job", () => {
  it("ends one from either side, and only one there is", async () => {
    const { ask, held } = await connect([sampleHire("pip", "fern"), sampleHire("moss", "pip")]);

    expect((await ask("end_job", { critter_id: "fern" })).text).toBe(
      "Fern doesn't work for you any more.",
    );
    expect((await ask("end_job", { critter_id: "moss" })).text).toBe(
      "You don't work for Moss any more.",
    );
    expect((await ask("end_job", { critter_id: "fern" })).isError).toBe(true);
    expect(held.hires).toEqual([]);
  });
});
