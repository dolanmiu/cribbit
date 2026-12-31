// @vitest-environment node
import { describe, expect, it } from "vitest";

import { chooseAgent } from "./agentChoice";

describe("chooseAgent", () => {
  it("picks the first agent whose API key is set", () => {
    expect(chooseAgent({ GEMINI_API_KEY: "g" })).toMatchObject({
      kind: "chosen",
      label: "Gemini",
    });
    expect(chooseAgent({ ANTHROPIC_API_KEY: "a", GEMINI_API_KEY: "g" })).toMatchObject({
      label: "Claude",
      launch: ["npx", "-y", expect.stringContaining("claude-agent-acp")],
    });
  });

  it("picks the agent of the first key added here over one set in the shell", () => {
    const added = [{ id: "play", name: "Play", agent: "gemini", quota: null }];

    expect(chooseAgent({ ANTHROPIC_API_KEY: "a" }, undefined, added)).toMatchObject({
      label: "Gemini",
    });
    expect(chooseAgent({}, "claude", added)).toMatchObject({ label: "Claude" });
  });

  it("runs the agent someone names, keys or not", () => {
    expect(chooseAgent({ PUNKTOWN_AGENT: "qwen" })).toMatchObject({
      label: "Qwen Code",
      launch: expect.arrayContaining(["--acp"]),
    });
    expect(chooseAgent({ PUNKTOWN_AGENT: "qwen" }, "gemini")).toMatchObject({ label: "Gemini" });
    expect(chooseAgent({}, "robot")).toEqual({
      kind: "none",
      reason: 'There\'s no agent called "robot". Choose one of claude, codex, gemini, qwen.',
    });
  });

  it("runs any ACP agent given as a command", () => {
    expect(chooseAgent({ PUNKTOWN_AGENT_COMMAND: " goose  acp ", ANTHROPIC_API_KEY: "a" })).toEqual(
      {
        kind: "chosen",
        label: "goose acp",
        launch: ["goose", "acp"],
      },
    );
  });

  it("says how to set one up when there is none", () => {
    expect(chooseAgent({ ANTHROPIC_API_KEY: " " })).toMatchObject({
      kind: "none",
      reason: expect.stringContaining("ANTHROPIC_API_KEY"),
    });
    // Codex would take one only by keeping it as the person's own sign-in.
    expect(chooseAgent({ OPENAI_API_KEY: "sk-1" })).toMatchObject({
      kind: "none",
      reason: expect.stringContaining("punktown keys add"),
    });
  });
});
