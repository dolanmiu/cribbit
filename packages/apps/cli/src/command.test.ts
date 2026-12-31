// @vitest-environment node
import { describe, expect, it } from "vitest";

import { readCommand } from "./command";

describe("readCommand", () => {
  it("runs the critter, with a task from the words given, quoted or not", () => {
    expect(readCommand([])).toEqual({
      kind: "run",
      agent: undefined,
      crib: undefined,
      task: undefined,
      refresh: true,
      chats: true,
      crew: 1,
    });
    expect(readCommand(["fix", "the", "flaky", "test"])).toEqual({
      kind: "run",
      agent: undefined,
      crib: undefined,
      task: "fix the flaky test",
      refresh: true,
      chats: true,
      crew: 1,
    });
    expect(readCommand(["--agent", "codex", "tidy the README"])).toEqual({
      kind: "run",
      agent: "codex",
      crib: undefined,
      task: "tidy the README",
      refresh: true,
      chats: true,
      crew: 1,
    });
  });

  it("runs the critter in the crib named, for someone in more than one", () => {
    expect(readCommand(["--crib", "Thistle Hollow", "--agent", "claude", "sweep", "up"])).toEqual({
      kind: "run",
      agent: "claude",
      crib: "Thistle Hollow",
      task: "sweep up",
      refresh: true,
      chats: true,
      crew: 1,
    });
    expect(readCommand(["sweep", "--crib"])).toEqual({
      kind: "wrong",
      message: 'Say which crib after --crib, such as --crib "Mossbell Meadow".',
    });
    expect(readCommand(["--crib", "--no-chats"])).toMatchObject({ kind: "wrong" });
  });

  it("leaves wired-up furniture alone when asked not to refresh it", () => {
    expect(readCommand(["--no-refresh", "tidy", "up"])).toEqual({
      kind: "run",
      agent: undefined,
      crib: undefined,
      task: "tidy up",
      refresh: false,
      chats: true,
      crew: 1,
    });
  });

  it("keeps the critter's agent out of chats when asked to", () => {
    expect(readCommand(["--no-chats", "tidy", "up", "--no-refresh"])).toEqual({
      kind: "run",
      agent: undefined,
      crib: undefined,
      task: "tidy up",
      refresh: false,
      chats: false,
      crew: 1,
    });
  });

  it("runs a crew of critters in the checkout, of a size it can run", () => {
    expect(readCommand(["--crew", "3", "fix the test"])).toMatchObject({
      kind: "run",
      task: "fix the test",
      crew: 3,
    });
    expect(readCommand(["--crew", "0"])).toEqual({
      kind: "wrong",
      message: "A crew is 1 to 8 critters.",
    });
    expect(readCommand(["--crew", "two"])).toMatchObject({ kind: "wrong" });
    expect(readCommand(["--crew"])).toEqual({
      kind: "wrong",
      message: "Say how many critters after --crew, such as --crew 3.",
    });
  });

  it("serves the crib's tools to a critter's agent", () => {
    expect(readCommand(["mcp", "--crib", "c1", "--critter", "pip"])).toEqual({
      kind: "mcp",
      cribId: "c1",
      critterId: "pip",
    });
    expect(readCommand(["mcp", "--critter", "pip", "--crib", "c1"])).toMatchObject({ kind: "mcp" });
    expect(readCommand(["mcp", "--crib", "c1"])).toMatchObject({ kind: "wrong" });
    expect(readCommand(["mcp", "--crib", "--critter", "pip"])).toMatchObject({ kind: "wrong" });
  });

  it("signs out, or shows how to use it", () => {
    expect(readCommand(["sign-out"])).toEqual({ kind: "signOut" });
    expect(readCommand(["--help"])).toEqual({ kind: "help" });
    expect(readCommand(["review", "-h"])).toEqual({ kind: "help" });
  });

  it("reads listing the crib's plugins, and signing in to or out of one by name", () => {
    expect(readCommand(["plugins"])).toEqual({ kind: "plugins", action: "list" });
    expect(readCommand(["plugins", "sign-in", "Google", "Calendar"])).toEqual({
      kind: "plugins",
      action: "signIn",
      plugin: "Google Calendar",
    });
    expect(readCommand(["plugins", "sign-out", "Notion"])).toEqual({
      kind: "plugins",
      action: "signOut",
      plugin: "Notion",
    });
    expect(readCommand(["plugins", "sign-in"])).toEqual({
      kind: "wrong",
      message: "Say which plugin: punktown plugins sign-in <name>",
    });
  });

  it("reads adding up what this month's calls cost, or another month's", () => {
    expect(readCommand(["spending"])).toEqual({ kind: "spending" });
    expect(readCommand(["keys"])).toEqual({ kind: "keys", action: "list" });
    expect(readCommand(["keys", "quota", "Side", "project", "20"])).toEqual({
      kind: "keys",
      action: "quota",
      name: "Side project",
      amount: "20",
    });
    expect(readCommand(["keys", "add"])).toMatchObject({ kind: "wrong" });
    expect(readCommand(["spending", "2026-11"])).toEqual({ kind: "spending", month: "2026-11" });

    for (const wrong of [["november"], ["2026-13"], ["2026-11", "2026-12"]]) {
      expect(readCommand(["spending", ...wrong])).toEqual({
        kind: "wrong",
        message: "Say which month: punktown spending 2026-11",
      });
    }
  });

  it("reads saying or setting how many agents work at once on this computer", () => {
    expect(readCommand(["agents"])).toEqual({ kind: "agents" });
    expect(readCommand(["agents", "limit", "4"])).toEqual({ kind: "agents", atOnce: 4 });
    expect(readCommand(["agents", "limit", "off"])).toEqual({ kind: "agents", atOnce: null });

    for (const wrong of [["limit"], ["limit", "0"], ["limit", "2.5"], ["limit", "51"], ["more"]]) {
      expect(readCommand(["agents", ...wrong])).toEqual({
        kind: "wrong",
        message:
          "Say how many, from 1 to 50: punktown agents limit 4, or punktown agents limit off.",
      });
    }
  });

  it.each([
    [["--agent"], "Say which agent"],
    [["--agent", "--help-me"], "Say which agent"],
    [["--fast", "go"], "There's no --fast option"],
    [["x".repeat(201)], "Keep the task to 200 characters"],
  ])("explains what's wrong with %j", (args, message) => {
    expect(readCommand(args)).toMatchObject({
      kind: "wrong",
      message: expect.stringContaining(message),
    });
  });
});
