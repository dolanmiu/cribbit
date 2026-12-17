// @vitest-environment node
import { agent, methods, PROTOCOL_VERSION } from "@agentclientprotocol/sdk";
import { afterEach, describe, expect, it, vi } from "vitest";

import { cutShortMs, handshakeMs, runAcpTask } from "./acpTask";
import { fakeAgent, say, task } from "./acpTask.test-utils";
import { createInbox } from "./inbox";

/** An agent that answers the handshake only as far as `answers` goes, then goes quiet. */
const quietAgent = (answers: "nothing" | "initialize") =>
  agent({ name: "quiet" })
    .onRequest(methods.agent.initialize, () =>
      answers === "nothing"
        ? new Promise<never>(() => {})
        : { protocolVersion: PROTOCOL_VERSION, authMethods: [] },
    )
    .onRequest(methods.agent.session.new, () => new Promise<never>(() => {}));

describe("runAcpTask: waiting on an agent", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it.each(["nothing", "initialize"] as const)(
    "fails the task when an agent that answers %s goes quiet in the handshake",
    async (answers) => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      const { given } = task();
      const outcome = runAcpTask(quietAgent(answers), given);

      await vi.advanceTimersByTimeAsync(handshakeMs);

      expect(await outcome).toEqual({
        ok: false,
        summary: "The agent didn't answer within 3 minutes, so it was stopped.",
      });
    },
  );

  it("stops waiting on the handshake as soon as the task is stopped", async () => {
    const { given, controller } = task();
    const outcome = runAcpTask(quietAgent("nothing"), given);

    controller.abort();

    expect(await outcome).toEqual({ ok: false, summary: "Stopped before it finished." });
  });

  it("holds a message's cancel until the agent has started its turn", async () => {
    const { given } = task();
    const messages = createInbox();
    const onCancel = vi.fn();
    let cancelledEarly = true;

    await runAcpTask(
      fakeAgent(async (client, sessionId, _signal, prompt) => {
        if (prompt !== given.prompt) {
          return "end_turn";
        }

        messages.send("Use the fake clock");
        await new Promise((resolve) => setTimeout(resolve, 20));
        cancelledEarly = onCancel.mock.calls.length > 0;
        await say(client, sessionId, "Reading the clock…");
        await vi.waitFor(() => expect(onCancel).toHaveBeenCalled());
        return "cancelled";
      }, onCancel),
      { ...given, messages },
    );

    expect(cancelledEarly).toBe(false);
    expect(onCancel).toHaveBeenCalledOnce();
  });

  it("tells the person when the agent is slow to stop for their message", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const { given, reported } = task();
    const messages = createInbox();
    let endTurn = (): void => {};

    const outcome = runAcpTask(
      fakeAgent(async (client, sessionId, _signal, prompt) => {
        if (prompt !== given.prompt) {
          return "end_turn";
        }

        await say(client, sessionId, "Reading the clock…");
        messages.send("Use the fake clock");
        // It ignores the cancel, and ends its turn only when it's ready.
        await new Promise<void>((resolve) => {
          endTurn = resolve;
        });
        return "end_turn";
      }),
      { ...given, messages },
    );

    await vi.advanceTimersByTimeAsync(cutShortMs - 1);
    expect(reported.join("\n")).not.toContain("hasn't stopped");

    await vi.advanceTimersByTimeAsync(1);
    expect(reported).toContain(
      "The agent hasn't stopped to hear your message yet. It gets it as soon as its turn ends.",
    );

    endTurn();
    expect(await outcome).toMatchObject({ ok: true });
  });
});
