import { describe, expect, it } from "vitest";

import { chatSettings, freeWillSettings, olderTaskDefaults } from "@punktown/models";

import { sampleCrib } from "../sampleCrib.test-utils";
import type { FreeChoice } from "./freeChoices";
import { whimFrom, whimPrompt } from "./whimPrompt";

const choices: readonly FreeChoice[] = [
  { kind: "piece", furnitureId: "tv-1", errand: "fun", words: "Watching the television" },
  { kind: "chat", critterId: "bramble", words: "Chatting with Bramble" },
  { kind: "potter", words: "Pottering about the garden" },
];

const ask = (offered = choices): string =>
  whimPrompt({
    crib: {
      ...sampleCrib(),
      tasks: [
        {
          ...olderTaskDefaults,
          id: "t1",
          critterId: "bramble",
          title: "Book the dentist",
          state: "done",
          order: 0,
          updatedAtMs: 5,
        },
      ],
    },
    critter: { id: "pip", name: "Pip" },
    needs: { levels: { hunger: 90, energy: 41.6, fun: 20, social: 60, hygiene: 80, comfort: 70 } },
    choices: offered,
    lately: [{ did: "Having a bath", thought: "Bubbles.", atMs: Date.UTC(2026, 11, 24, 9, 5) }],
    timeZone: "UTC",
    nowMs: Date.UTC(2026, 11, 24, 14, 30),
  });

describe("whimPrompt", () => {
  it("asks what it fancies, by how it feels, what it did last and what there is", () => {
    const prompt = ask();

    expect(prompt).toContain("You're Pip");
    expect(prompt).toContain("It's 14:30.");
    expect(prompt).toContain("energy 42, fun 20");
    expect(prompt).toContain("- 09:05: Having a bath");
    expect(prompt).toContain("1. Watching the television");
    expect(prompt).toContain(
      '2. Chatting with Bramble the bear, who lately finished: "Book the dentist"',
    );
    expect(prompt).toContain("- say:");
  });

  it("says nothing of what to say with nobody to say it to", () => {
    expect(ask([choices[0], choices[2]])).not.toContain("- say:");
  });
});

describe("whimFrom", () => {
  const read = (said: unknown) => whimFrom(JSON.stringify(said), choices, "Pip");

  it("reads the choice and the thought, whatever's said around it", () => {
    expect(
      whimFrom('Right then: {"choice": 1, "thought": " Feet  up. "} There.', choices, "Pip"),
    ).toEqual({ choice: choices[0], thought: "Feet up.", opening: null });
    expect(read({ choice: "3" })).toEqual({ choice: choices[2], thought: "", opening: null });
  });

  it("opens a chat with what it says first, and doesn't start one with nothing", () => {
    expect(read({ choice: 2, thought: "Ooh.", say: '"Pip: Shall we plan tea?"' })).toEqual({
      choice: choices[1],
      thought: "Ooh.",
      opening: "Shall we plan tea?",
    });
    expect(read({ choice: 2, thought: "Ooh." })).toBeNull();
  });

  it("holds what it says to its length", () => {
    const whim = read({ choice: 2, thought: "o".repeat(900), say: "word ".repeat(90) });

    expect(whim?.thought).toHaveLength(freeWillSettings.thoughtLength);
    expect(whim?.opening?.length).toBeLessThanOrEqual(chatSettings.lineLength);
  });

  it("makes nothing of anything it wasn't offered", () => {
    for (const said of [{ choice: 0 }, { choice: 4 }, { choice: 1.5 }, { choice: "tv" }, {}, []]) {
      expect(read(said)).toBeNull();
    }

    expect(whimFrom("I'd like a nap", choices, "Pip")).toBeNull();
  });
});
