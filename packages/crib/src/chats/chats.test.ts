import { describe, expect, it } from "vitest";

import { chatSettings, taskReviewDefaults } from "@cribbit/models";

import type { QueuedTask, RunningCrib, StoredCritter } from "../runningCrib";
import { sampleCrib, sampleRunner } from "../sampleCrib.test-utils";
import {
  chatIsLive,
  chatLine,
  chatPartner,
  chatPrompt,
  chatWith,
  type StoredChat,
  whoseTurn,
} from "./chats";

const nowMs = 1_000_000_000;

const chat = (overrides: Partial<StoredChat> = {}): StoredChat => {
  return {
    id: "clover_pip",
    critters: ["pip", "clover"],
    lines: [],
    over: false,
    updatedAtMs: nowMs,
    ...overrides,
  };
};

/**
 * The sample crib with every critter run by its own terminal's agent and done
 * with its work, unless told otherwise.
 */
const withAgents = (change: (critter: StoredCritter) => Partial<StoredCritter> = () => ({})) => {
  const crib = sampleCrib();

  return {
    ...crib,
    runners: crib.critters.map(({ id }) =>
      sampleRunner({ id: `runner-${id}`, kind: "cli", home: id, heartbeatAtMs: nowMs }),
    ),
    critters: crib.critters.map((critter) => ({
      ...critter,
      home: critter.id,
      runner: `runner-${critter.id}`,
      status: "complete" as const,
      ...change(critter),
    })),
  } satisfies RunningCrib;
};

describe("a chat", () => {
  it("takes turns, the one who started first, until it's said out", () => {
    expect(whoseTurn(chat(), nowMs)).toBe("pip");
    expect(whoseTurn(chat({ lines: ["Morning!"] }), nowMs)).toBe("clover");

    const saidOut = chat({ lines: Array.from({ length: chatSettings.mostLines }, () => "Hi") });

    expect(chatIsLive(saidOut, nowMs)).toBe(false);
    expect(whoseTurn(saidOut, nowMs)).toBeNull();
  });

  it("is over once ended, or left hanging too long", () => {
    const stale = nowMs + chatSettings.staleAfterSeconds * 1000;

    expect(chatIsLive(chat({ over: true }), nowMs)).toBe(false);
    expect(chatIsLive(chat(), stale - 1)).toBe(true);
    expect(chatIsLive(chat(), stale)).toBe(false);
    expect(chatWith([chat()], "clover", nowMs)?.id).toBe("clover_pip");
    expect(chatWith([chat()], "clover", stale)).toBeNull();
    expect(chatWith([chat()], "bramble", nowMs)).toBeNull();
  });
});

describe("chatPartner", () => {
  it("chats with another critter whose terminal runs it, done with its work", () => {
    expect(chatPartner(withAgents(), [], "pip", nowMs)).toBe("bramble");
  });

  it("goes round the household, the one chatted with longest ago first", () => {
    const earlier = [chat({ id: "bramble_pip", over: true, updatedAtMs: nowMs - 10 })];

    expect(chatPartner(withAgents(), earlier, "pip", nowMs)).toBe("clover");
  });

  it("leaves out critters with no agent, at work, already chatting, or whose terminal stopped", () => {
    const busy = withAgents(({ id }) =>
      id === "bramble" ? { status: "working" } : id === "clover" ? { home: null } : {},
    );
    const stopped = {
      ...withAgents(),
      runners: withAgents().runners.map((runner) => ({ ...runner, heartbeatAtMs: 0 })),
    };
    const chatting = [chat({ id: "bramble_clover", critters: ["bramble", "clover"] })];

    expect(chatPartner(busy, [], "pip", nowMs)).toBeNull();
    expect(chatPartner(stopped, [], "pip", nowMs)).toBeNull();
    expect(chatPartner(withAgents(), chatting, "pip", nowMs)).toBeNull();
  });
});

describe("chatLine", () => {
  it("keeps what the agent said, on one line, without its name or quotes", () => {
    expect(chatLine("Morning, Clover!", "Pip")).toBe("Morning, Clover!");
    expect(chatLine('Pip: "Morning,\n  Clover!"', "Pip")).toBe("Morning, Clover!");
    expect(chatLine('"Pip: Morning, Clover!"', "Pip")).toBe("Morning, Clover!");
    expect(chatLine("“Lovely day.”", "Pip")).toBe("Lovely day.");
    expect(chatLine("Clover's ears aren't quoted'", "Pip")).toBe("Clover's ears aren't quoted'");
  });

  it("cuts a long line at a word, and has nothing for an empty one", () => {
    const long = chatLine("word ".repeat(60), "Pip") ?? "";

    expect(long.length).toBeLessThanOrEqual(chatSettings.lineLength);
    expect(long).toMatch(/word…$/u);
    expect(chatLine("  \n ", "Pip")).toBeNull();
    expect(chatLine('""', "Pip")).toBeNull();
  });
});

describe("chatPrompt", () => {
  const finished = (id: string, title: string, updatedAtMs: number): QueuedTask => ({
    id,
    critterId: "pip",
    title,
    state: "done",
    order: 1,
    updatedAtMs,
    ...taskReviewDefaults,
  });

  it("asks for the speaker's next line, with what both finished lately and what's been said", () => {
    const crib = {
      ...withAgents(),
      tasks: [finished("t1", "Write the Q3 roadmap", 2), finished("t2", "Tidy the README", 5)],
    };
    const prompt = chatPrompt(crib, chat({ lines: ["Morning, Clover!"] }), "clover");

    expect(prompt).toContain("You're playing Clover, a rabbit");
    expect(prompt).toContain("chatting on the bench with Pip the frog");
    expect(prompt).toContain('Lately Pip finished: "Tidy the README", "Write the Q3 roadmap".');
    expect(prompt).toContain("Lately Clover finished: nothing yet.");
    expect(prompt).toContain("The chat so far:\nPip: Morning, Clover!");
    expect(prompt).toContain("Don't use any tools");
  });

  it("asks the last speaker to say goodbye", () => {
    const lines = Array.from({ length: chatSettings.mostLines - 1 }, () => "Hi");

    expect(chatPrompt(withAgents(), chat({ lines }), "clover")).toContain("say goodbye");
    expect(chatPrompt(withAgents(), chat(), "pip")).toContain("You're starting the chat.");
  });
});
