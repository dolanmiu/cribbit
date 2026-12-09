// @vitest-environment node
import {
  agent,
  type AgentContext,
  methods,
  PROTOCOL_VERSION,
  RequestError,
  type RequestPermissionRequest,
  type RequestPermissionResponse,
  type StopReason,
  type ToolKind,
} from "@agentclientprotocol/sdk";
import { describe, expect, it, vi } from "vitest";

import { runAcpTask } from "./acpTask";
import type { AgentTask, PermissionAnswer } from "./agentTask";

/** What the fake agent does with a prompt, talking back to the client as it goes. */
type Script = (client: AgentContext, sessionId: string, signal: AbortSignal) => Promise<StopReason>;

/** An ACP agent in the same process, so the client is tested over the real protocol. */
const fakeAgent = (script: Script, onCancel = vi.fn()) => {
  return agent({ name: "fake" })
    .onRequest(methods.agent.initialize, () => ({
      protocolVersion: PROTOCOL_VERSION,
      authMethods: [],
    }))
    .onRequest(methods.agent.session.new, () => ({ sessionId: "session-1" }))
    .onRequest(methods.agent.session.prompt, ({ client, params, signal }) =>
      script(client, params.sessionId, signal).then((stopReason) => ({ stopReason })),
    )
    .onNotification(methods.agent.session.cancel, onCancel);
};

/** The crib's tools, as the terminal hands them to its critter's agent. */
const cribTools = {
  name: "cribbit",
  command: "/usr/bin/node",
  args: ["/cribbit/Cli.js", "mcp", "--crib", "c1", "--critter", "burrow"],
  env: [],
};

const task = (answer: PermissionAnswer = "once", controller = new AbortController()) => {
  const reported: string[] = [];
  const acted: string[] = [];
  const ask = vi.fn<AgentTask["ask"]>(async () => answer);
  const given: AgentTask = {
    prompt: "Fix the flaky test",
    cwd: "/work/burrow",
    mcpServers: [cribTools],
    signal: controller.signal,
    ask,
    report: (line) => reported.push(line),
    act: (activity) => acted.push(activity),
  };

  return { given, ask, reported, acted, controller };
};

/** The agent taking a step of `kind`, as it tells the client before it does. */
const step = (client: AgentContext, sessionId: string, title: string, kind?: ToolKind) =>
  client.notify(methods.client.session.update, {
    sessionId,
    update: { sessionUpdate: "tool_call", toolCallId: title, title, kind },
  });

const say = (client: AgentContext, sessionId: string, text: string) =>
  client.notify(methods.client.session.update, {
    sessionId,
    update: { sessionUpdate: "agent_message_chunk", content: { type: "text", text } },
  });

/** The agent asking the client for permission, as an agent does before it acts. */
const requestPermission = (client: AgentContext, request: RequestPermissionRequest) =>
  client.request(
    methods.client.session.requestPermission,
    request,
  ) as Promise<RequestPermissionResponse>;

const permissionOptions: RequestPermissionRequest["options"] = [
  { optionId: "yes", name: "Allow", kind: "allow_once" },
  { optionId: "always", name: "Always", kind: "allow_always" },
  { optionId: "no", name: "Reject", kind: "reject_once" },
];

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

  it.each([
    ["once", "yes"],
    ["always", "always"],
    ["no", "no"],
  ] as const)("asks the person before the agent acts, passing on %s", async (answer, optionId) => {
    const { given, ask } = task(answer);
    let chosen: unknown;

    await runAcpTask(
      fakeAgent(async (client, sessionId) => {
        const { outcome } = await requestPermission(client, {
          sessionId,
          toolCall: { toolCallId: "t1", title: "Edit src/clock.ts", kind: "edit" },
          options: permissionOptions,
        });
        chosen = outcome;
        return "end_turn";
      }),
      given,
    );

    expect(ask).toHaveBeenCalledWith({ action: "Edit src/clock.ts", canAlways: true });
    expect(chosen).toEqual({ outcome: "selected", optionId });
  });

  it("cancels when the agent offers no answer that fits", async () => {
    const { given } = task("always");
    let chosen: unknown;

    await runAcpTask(
      fakeAgent(async (client, sessionId) => {
        chosen = (
          await requestPermission(client, {
            sessionId,
            toolCall: { toolCallId: "t1", kind: "delete" },
            options: [permissionOptions[2]],
          })
        ).outcome;
        return "end_turn";
      }),
      given,
    );

    expect(chosen).toEqual({ outcome: "cancelled" });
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

    expect(outcome).toEqual({ ok: false, summary: "Stopped before it finished." });
  });

  it("gives the agent the crib's tools for the task", async () => {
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

  it("gives the crib's plugins only to an agent that can reach remote servers", async () => {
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
  });
});
