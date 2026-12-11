// @vitest-environment node
import { describe, expect, it } from "vitest";

import type { AgentTask } from "@cribbit/crib/agents";

import { runLaunchedAgent } from "./launchAgent";

const task: AgentTask = {
  prompt: "Fix the flaky test",
  cwd: process.cwd(),
  mcpServers: [],
  signal: new AbortController().signal,
  ask: async () => "no",
  report: () => {},
  act: () => {},
};

describe("runLaunchedAgent", () => {
  it("says when the agent can't be started", async () => {
    expect(await runLaunchedAgent(["cribbit-no-such-agent"], task)).toMatchObject({
      ok: false,
      summary: expect.stringContaining("couldn't start"),
    });
  });

  it("says why an agent that dies early did, from what it printed", async () => {
    const dies = ["node", "-e", "console.error('ANTHROPIC_API_KEY is not set'); process.exit(3)"];

    expect(await runLaunchedAgent(dies, task)).toEqual({
      ok: false,
      summary: "The agent stopped unexpectedly (exit 3): ANTHROPIC_API_KEY is not set",
    });
  });
});
