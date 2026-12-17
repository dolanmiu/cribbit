// @vitest-environment node
import { type AgentContext, methods } from "@agentclientprotocol/sdk";
import { describe, expect, it, vi } from "vitest";

import { runAcpTask } from "./acpTask";
import { fakeAgent, say, step, task } from "./acpTask.test-utils";
import type { AgentTask } from "./agentTask";

/** The agent telling the client what the session has cost so far, as ACP's `usage_update` does. */
const costs = (client: AgentContext, sessionId: string, amount: number) =>
  client.notify(methods.client.session.update, {
    sessionId,
    update: {
      sessionUpdate: "usage_update",
      used: 1000,
      size: 200_000,
      cost: { amount, currency: "USD" },
    },
  });

const resume: NonNullable<AgentTask["resume"]> = {
  sessionId: "earlier-session",
  prompt: "Someone looked your work over and sent it back. What's left to do: Cover Windows too",
  spentBefore: { amount: 1.5, currency: "USD" },
};

/** An agent that answers each prompt with `words`, after saying the session now costs `total`. */
const answering =
  (prompts: string[], words: string, total: number) =>
  async (client: AgentContext, sessionId: string, _signal: AbortSignal, prompt: string) => {
    prompts.push(prompt);
    await costs(client, sessionId, total);
    await say(client, sessionId, words);
    return "end_turn" as const;
  };

describe("runAcpTask: picking an earlier try's conversation up", () => {
  it("resumes it where the agent can, telling it only what's new", async () => {
    const { given, reported } = task();
    const prompts: string[] = [];
    const pickUp = vi.fn();
    const onSession = vi.fn();
    const outcome = await runAcpTask(
      fakeAgent(answering(prompts, "Covered Windows.", 2), vi.fn(), {
        capabilities: { sessionCapabilities: { resume: {} }, loadSession: true },
        pickUp,
      }),
      { ...given, resume, onSession },
    );

    expect(pickUp).toHaveBeenCalledWith("resume", "earlier-session", expect.anything());
    expect(onSession).toHaveBeenCalledWith("earlier-session");
    expect(prompts).toEqual([resume.prompt]);
    expect(reported).toContain("Picked its earlier conversation up.");
    expect(outcome.spent?.cost).toEqual({ amount: 0.5, currency: "USD" });
  });

  it("replays it where the agent can only load it, counting none of the replay as this try's", async () => {
    const { given, reported } = task();
    const prompts: string[] = [];
    const outcome = await runAcpTask(
      fakeAgent(answering(prompts, "Covered Windows.", 2.25), vi.fn(), {
        capabilities: { loadSession: true },
        pickUp: async (_by, sessionId, client) => {
          await step(client, sessionId, "Read src/clock.ts", "read");
          await say(client, sessionId, "Fixed the clock.");
          await costs(client, sessionId, 2);
        },
      }),
      { ...given, resume },
    );

    expect(prompts).toEqual([resume.prompt]);
    expect(reported).not.toContain("Read src/clock.ts");
    expect(outcome.said).toBe("Covered Windows.");
    expect(outcome.spent?.cost).toEqual({ amount: 0.25, currency: "USD" });
  });

  it("starts afresh, saying so, where the agent can't pick it up or can't find it", async () => {
    const { given, reported } = task();
    const prompts: string[] = [];
    const onSession = vi.fn();

    await runAcpTask(fakeAgent(answering(prompts, "Done.", 1)), { ...given, resume, onSession });
    await runAcpTask(
      fakeAgent(answering(prompts, "Done.", 1), vi.fn(), {
        capabilities: { loadSession: true },
        pickUp: () => {
          throw new Error("No such session");
        },
      }),
      { ...given, resume, onSession },
    );

    expect(prompts).toEqual([given.prompt, given.prompt]);
    expect(onSession.mock.calls).toEqual([["session-1"], ["session-1"]]);
    expect(reported).toEqual([
      "This agent can't pick its earlier conversation up, so it starts afresh.",
      "Its earlier conversation couldn't be picked up, so it starts afresh.",
    ]);
  });
});
