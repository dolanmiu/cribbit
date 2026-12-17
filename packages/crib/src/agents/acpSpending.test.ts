// @vitest-environment node
import { type AgentContext, methods } from "@agentclientprotocol/sdk";
import { describe, expect, it, vi } from "vitest";

import { runAcpTask } from "./acpTask";
import { fakeAgent, say, task } from "./acpTask.test-utils";
import { createInbox } from "./inbox";

/** The agent telling the client what the session has cost so far, as ACP's `usage_update` does. */
const costs = (client: AgentContext, sessionId: string, amount: number, currency = "USD") =>
  client.notify(methods.client.session.update, {
    sessionId,
    update: {
      sessionUpdate: "usage_update",
      used: 1000,
      size: 200_000,
      cost: { amount, currency },
    },
  });

const used = (totalTokens: number) => ({
  totalTokens,
  inputTokens: totalTokens - 10,
  outputTokens: 10,
});

describe("what an agent's work cost", () => {
  it("adds up each turn's tokens once, and keeps the session's cost as it last said", async () => {
    const { given } = task();
    const messages = createInbox();
    const onCancel = vi.fn();
    let turns = 0;
    const outcome = await runAcpTask(
      fakeAgent(async (client, sessionId) => {
        turns += 1;

        if (turns > 1) {
          await costs(client, sessionId, 0.84);
          await say(client, sessionId, "Used the fake clock.");
          return { stopReason: "end_turn", usage: used(800) };
        }

        await costs(client, sessionId, 0.3);
        await say(client, sessionId, "Reading the clock…");
        messages.send("Use the fake clock");
        await vi.waitFor(() => expect(onCancel).toHaveBeenCalled());
        return { stopReason: "cancelled", usage: used(1200) };
      }, onCancel),
      { ...given, messages },
    );

    expect(outcome.spent).toEqual({ tokens: 2000, cost: { amount: 0.84, currency: "USD" } });
  });

  it("says nothing of what the agent doesn't say", async () => {
    const { given } = task();
    const outcome = await runAcpTask(
      fakeAgent(async (client, sessionId) => {
        await client.notify(methods.client.session.update, {
          sessionId,
          update: { sessionUpdate: "usage_update", used: 10, size: 100 },
        });
        return "end_turn";
      }),
      given,
    );

    expect(outcome.spent).toEqual({ tokens: null, cost: null });
  });
});
