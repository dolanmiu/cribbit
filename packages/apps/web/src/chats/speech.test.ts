import { describe, expect, it } from "vitest";

import type { StoredChat } from "@punktown/crib";
import { chatSettings } from "@punktown/models";

import { chattingAt, lingerMs, speechOf } from "./speech";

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

describe("speechOf", () => {
  it("shows the last line over its speaker, and a thought over whoever speaks next", () => {
    expect(speechOf([chat()], nowMs)).toEqual([{ critterId: "pip", words: null }]);
    expect(speechOf([chat({ lines: ["Morning!", "Hello, Pip."] })], nowMs)).toEqual([
      { critterId: "clover", words: "Hello, Pip." },
      { critterId: "pip", words: null },
    ]);
  });

  it("keeps a finished chat's goodbye up a moment, and drops one left hanging", () => {
    const lines = Array.from({ length: chatSettings.mostLines }, (_, at) => `Line ${at}`);
    const saidOut = chat({ lines, over: true });
    const hanging = chat({ lines: ["Morning!"] });
    const stale = nowMs + chatSettings.staleAfterSeconds * 1000;

    expect(speechOf([saidOut], nowMs + lingerMs - 1)).toEqual([
      { critterId: "clover", words: `Line ${chatSettings.mostLines - 1}` },
    ]);
    expect(speechOf([saidOut], nowMs + lingerMs)).toEqual([]);
    expect(speechOf([hanging], stale)).toEqual([]);
  });
});

describe("chattingAt", () => {
  it("gathers the critters in chats going on", () => {
    const chats = [chat(), chat({ id: "bramble_moss", critters: ["bramble", "moss"], over: true })];

    expect([...chattingAt(chats, nowMs)]).toEqual(["pip", "clover"]);
  });
});
