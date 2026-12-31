// @vitest-environment node
import { methods, RequestError, type SessionModeState } from "@agentclientprotocol/sdk";
import { describe, expect, it, vi } from "vitest";

import { runAcpTask } from "./acpTask";
import { fakeAgent, permissionOptions, requestPermission, task } from "./acpTask.test-utils";
import { askingFirst } from "./askingFirst";
import { knownAgents } from "./knownAgents";

const offered: SessionModeState = {
  currentModeId: "agent",
  availableModes: ["read-only", "agent"].map((id) => ({ id, name: id })),
};

/** An agent that starts out deciding for itself, and whether it was ever given the task. */
const decidesForItself = (onSet: (modeId: string) => void = () => {}) => {
  const prompted = vi.fn();
  const agent = fakeAgent(
    async () => {
      prompted();
      return "end_turn";
    },
    vi.fn(),
    { modes: { offered, onSet } },
  );

  return { agent, prompted };
};

describe("runAcpTask: an agent that must ask first", () => {
  it("is put in the mode it asks in before it hears the task", async () => {
    const order: string[] = [];
    const { agent, prompted } = decidesForItself((modeId) => order.push(modeId));

    prompted.mockImplementation(() => order.push("task"));
    await runAcpTask(agent, { ...task().given, asksIn: "read-only" });

    expect(order).toEqual(["read-only", "task"]);
  });

  it("isn't given the task when it can't be, since it would act unasked", async () => {
    const { agent, prompted } = decidesForItself(() => {
      throw RequestError.invalidParams();
    });

    expect(await runAcpTask(agent, { ...task().given, asksIn: "read-only" })).toEqual({
      ok: false,
      summary: "The agent couldn't be set to ask before it changes anything, so it wasn't started.",
    });
    expect(prompted).not.toHaveBeenCalled();
  });

  it("is left in its own mode when it asks anyway", async () => {
    const onSet = vi.fn();
    const { agent, prompted } = decidesForItself(onSet);

    await runAcpTask(agent, { ...task().given, asksIn: null });

    expect(onSet).not.toHaveBeenCalled();
    expect(prompted).toHaveBeenCalledOnce();
  });
});

describe("askingFirst", () => {
  it("has Codex ask, and leaves the rest and a person's own agent as they come", async () => {
    const runAgent = vi.fn(async () => ({ ok: true, summary: "Done." }));
    const launches = [...knownAgents.map(({ launch }) => launch), ["my-agent"]];

    for (const launch of launches) {
      await askingFirst(runAgent)(launch, task().given);
    }

    expect(
      runAgent.mock.calls.map((call: unknown[]) => (call[1] as { asksIn: unknown }).asksIn),
    ).toEqual([null, "read-only", null, null, null]);
  });
});

describe("runAcpTask: a question that leaves out what the agent said before", () => {
  /** Codex telling of a step that uses a server's tool, then asking about it by its id alone. */
  const usingATool = () => {
    const chosen: unknown[] = [];
    const agent = fakeAgent(async (client, sessionId) => {
      await client.notify(methods.client.session.update, {
        sessionId,
        update: {
          sessionUpdate: "tool_call",
          toolCallId: "t1",
          title: "punktown: write_note",
          kind: "execute",
          _meta: { is_mcp_tool_call: true },
        },
      });
      const { outcome } = await requestPermission(client, {
        sessionId,
        toolCall: { toolCallId: "t1", kind: "execute", status: "pending" },
        _meta: { is_mcp_tool_approval: true },
        options: permissionOptions,
      });
      chosen.push(outcome);
      return "end_turn";
    });

    return { agent, chosen };
  };

  it("names the tool it means", async () => {
    const { given, ask } = task();

    await runAcpTask(usingATool().agent, given);

    expect(ask).toHaveBeenCalledWith(expect.objectContaining({ action: "punktown: write_note" }));
  });

  it("doesn't take a server's tool for running a command, which a task that looks can't", async () => {
    const { given, ask, reported } = task();
    const { agent, chosen } = usingATool();

    await runAcpTask(agent, { ...given, onlyLooks: true });

    expect(ask).toHaveBeenCalledOnce();
    expect(chosen).toEqual([{ outcome: "selected", optionId: "yes" }]);
    expect(reported.filter((line) => line.startsWith("Not allowed"))).toEqual([]);
  });

  it("still refuses a command a task that looks asks about by its id alone", async () => {
    const { given, ask, reported } = task();
    const agent = fakeAgent(async (client, sessionId) => {
      await client.notify(methods.client.session.update, {
        sessionId,
        update: { sessionUpdate: "tool_call", toolCallId: "t1", title: "npm ci", kind: "execute" },
      });
      await requestPermission(client, {
        sessionId,
        toolCall: { toolCallId: "t1" },
        options: permissionOptions,
      });
      return "end_turn";
    });

    await runAcpTask(agent, { ...given, onlyLooks: true });

    expect(ask).not.toHaveBeenCalled();
    expect(reported).toContain("Not allowed, only looking: npm ci");
  });
});
