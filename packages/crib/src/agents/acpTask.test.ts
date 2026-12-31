// @vitest-environment node
import { agent, methods, PROTOCOL_VERSION, RequestError } from "@agentclientprotocol/sdk";
import { describe, expect, it, vi } from "vitest";

import { runAcpTask } from "./acpTask";
import {
  cribTools,
  fakeAgent,
  permissionOptions,
  requestPermission,
  say,
  step,
  task,
} from "./acpTask.test-utils";
import type { AgentTask, PermissionAnswer } from "./agentTask";
import { createInbox } from "./inbox";

describe("runAcpTask", () => {
  it("runs the task in the checkout, reporting each step and ending with what the agent said last", async () => {
    const { given, reported } = task();
    const outcome = await runAcpTask(
      fakeAgent(async (client, sessionId) => {
        await say(client, sessionId, "Let me look.");
        await client.notify(methods.client.session.update, {
          sessionId,
          update: {
            sessionUpdate: "tool_call",
            toolCallId: "t1",
            title: "Run npm test",
            kind: "execute",
          },
        });
        await say(client, sessionId, "Fixed the race ");
        await say(client, sessionId, "in the clock test.");
        return "end_turn";
      }),
      given,
    );

    expect(outcome).toEqual({
      ok: true,
      summary: "Fixed the race in the clock test.",
      said: "Fixed the race in the clock test.",
      spent: { tokens: null, cost: null },
    });
    expect(reported).toEqual(["Run npm test"]);
  });

  it("tells the meadow what kind of step the agent takes, and when it stops to think", async () => {
    const { given, acted } = task();

    await runAcpTask(
      fakeAgent(async (client, sessionId) => {
        await step(client, sessionId, "Read src/clock.ts", "read");
        await client.notify(methods.client.session.update, {
          sessionId,
          update: { sessionUpdate: "agent_thought_chunk", content: { type: "text", text: "Hm." } },
        });
        await step(client, sessionId, "Search for setTimeout", "search");
        await step(client, sessionId, "Delete old.ts", "delete");
        await step(client, sessionId, "Fetch the docs", "fetch");
        await step(client, sessionId, "Plan mode", "switch_mode");
        await step(client, sessionId, "Something");
        return "end_turn";
      }),
      given,
    );

    expect(acted).toEqual(["reading", "thinking", "searching", "writing", "fetching"]);
  });

  it("hears everything the agent sends, words and steps alike", async () => {
    const heard = vi.fn();
    const { given } = task();

    await runAcpTask(
      fakeAgent(async (client, sessionId) => {
        await say(client, sessionId, "Let me ");
        await say(client, sessionId, "look.");
        await step(client, sessionId, "Run npm test", "execute");
        return "end_turn";
      }),
      { ...given, heard },
    );

    expect(heard).toHaveBeenCalledTimes(3);
  });

  it("tells the agent to stop when the task is aborted", async () => {
    const { given, controller } = task();
    const onCancel = vi.fn();
    const outcome = await runAcpTask(
      fakeAgent(async () => {
        controller.abort();
        await vi.waitFor(() => expect(onCancel).toHaveBeenCalled());
        return "cancelled";
      }, onCancel),
      given,
    );

    expect(outcome).toEqual({
      ok: false,
      summary: "Stopped before it finished.",
      said: "",
      spent: { tokens: null, cost: null },
    });
  });

  it("cuts the agent's turn short for a message, which it gets as its next prompt", async () => {
    const { given } = task();
    const messages = createInbox();
    const onCancel = vi.fn();
    const prompts: string[] = [];
    const outcome = await runAcpTask(
      fakeAgent(async (client, sessionId, _signal, prompt) => {
        prompts.push(prompt);

        if (prompts.length > 1) {
          await say(client, sessionId, "Used the fake clock.");
          return "end_turn";
        }

        await say(client, sessionId, "Reading the clock…");
        messages.send("Use the fake clock");
        await vi.waitFor(() => expect(onCancel).toHaveBeenCalled());
        return "cancelled";
      }, onCancel),
      { ...given, messages },
    );

    expect(prompts[0]).toBe("Fix the flaky test");
    expect(prompts[1]).toContain("watching you work, says:\n\nUse the fake clock");
    expect(outcome).toEqual({
      ok: true,
      summary: "Used the fake clock.",
      said: "Used the fake clock.",
      spent: { tokens: null, cost: null },
    });
  });

  it("holds a message that comes while the agent asks until the person answers", async () => {
    const { given } = task();
    const messages = createInbox();
    const onCancel = vi.fn();
    let answer: (given: PermissionAnswer) => void = () => {};
    const ask = vi.fn<AgentTask["ask"]>(
      () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    );
    const prompts: string[] = [];
    let chosen: unknown;

    await runAcpTask(
      fakeAgent(async (client, sessionId, _signal, prompt) => {
        prompts.push(prompt);

        if (prompts.length > 1) {
          return "end_turn";
        }

        const asking = requestPermission(client, {
          sessionId,
          toolCall: { toolCallId: "t1", title: "Edit src/clock.ts", kind: "edit" },
          options: permissionOptions,
        });

        await vi.waitFor(() => expect(ask).toHaveBeenCalled());
        messages.send("Leave the tests alone");
        await new Promise((resolve) => setTimeout(resolve, 10));
        expect(onCancel).not.toHaveBeenCalled();

        answer("once");
        chosen = (await asking).outcome;
        await vi.waitFor(() => expect(onCancel).toHaveBeenCalled());
        return "cancelled";
      }, onCancel),
      { ...given, ask, messages },
    );

    expect(chosen).toEqual({ outcome: "selected", optionId: "yes" });
    expect(prompts[1]).toContain("Leave the tests alone");
  });

  it("gives the agent the town's tools for the task", async () => {
    const { given } = task();
    const opened = vi.fn();
    const withTools = agent({ name: "tools" })
      .onRequest(methods.agent.initialize, () => ({ protocolVersion: PROTOCOL_VERSION }))
      .onRequest(methods.agent.session.new, ({ params }) => {
        opened(params);

        return { sessionId: "session-1" };
      })
      .onRequest(methods.agent.session.prompt, () => ({ stopReason: "end_turn" as const }));

    await runAcpTask(withTools, given);

    expect(opened).toHaveBeenCalledWith({ cwd: "/work/burrow", mcpServers: [cribTools] });
  });

  it("gives the town's plugins only to an agent that can reach remote servers", async () => {
    const linear = {
      type: "http" as const,
      name: "Linear",
      url: "https://mcp.linear.app/mcp",
      headers: [],
    };
    const opened = vi.fn();
    const agentWith = (http: boolean) =>
      agent({ name: "remote" })
        .onRequest(methods.agent.initialize, () => ({
          protocolVersion: PROTOCOL_VERSION,
          agentCapabilities: { mcpCapabilities: { http } },
        }))
        .onRequest(methods.agent.session.new, ({ params }) => {
          opened(params.mcpServers);

          return { sessionId: "session-1" };
        })
        .onRequest(methods.agent.session.prompt, () => ({ stopReason: "end_turn" as const }));
    const withPlugins = () => {
      const made = task();

      return { ...made, given: { ...made.given, mcpServers: [cribTools, linear] } };
    };
    const reaches = withPlugins();
    const cannot = withPlugins();

    await runAcpTask(agentWith(true), reaches.given);
    await runAcpTask(agentWith(false), cannot.given);

    expect(opened.mock.calls).toEqual([[[cribTools, linear]], [[cribTools]]]);
    expect(reaches.reported).toEqual([]);
    expect(cannot.reported).toEqual([
      "This agent can't use remote servers, so it works without Linear.",
    ]);
  });

  it.each([
    [RequestError.internalError(undefined, "You've hit your limit"), "You've hit your limit"],
    [RequestError.internalError({ details: "Overloaded" }), "Overloaded"],
    [new TypeError("no such tool"), "no such tool"],
    [RequestError.internalError(), "The agent hit an error it didn't explain."],
  ])("fails with what the agent said went wrong, though it's still running", async (error, why) => {
    const { given } = task();
    const failing = fakeAgent(async () => {
      throw error;
    });

    expect(await runAcpTask(failing, given)).toMatchObject({
      ok: false,
      summary: expect.stringContaining(why),
    });
  });

  it("says when an agent needs signing in first", async () => {
    const { given } = task();
    const needsSignIn = agent({ name: "locked" })
      .onRequest(methods.agent.initialize, () => ({ protocolVersion: PROTOCOL_VERSION }))
      .onRequest(methods.agent.session.new, () => {
        throw RequestError.authRequired();
      });

    expect(await runAcpTask(needsSignIn, given)).toMatchObject({
      ok: false,
      summary: expect.stringContaining("needs signing in"),
    });

    const key = { id: "work", name: "Work", agent: "claude", quota: null };

    expect(await runAcpTask(needsSignIn, { ...given, key })).toMatchObject({
      ok: false,
      summary: expect.stringContaining("couldn't sign in with “Work”"),
    });
  });
});
