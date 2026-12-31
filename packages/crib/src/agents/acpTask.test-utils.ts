import {
  agent,
  type AgentCapabilities,
  type AgentContext,
  methods,
  type NewSessionRequest,
  PROTOCOL_VERSION,
  type RequestPermissionRequest,
  type RequestPermissionResponse,
  type SessionConfigOption,
  type SessionModeState,
  type StopReason,
  type ToolKind,
} from "@agentclientprotocol/sdk";
import { vi } from "vitest";

import type { AgentTask, PermissionAnswer } from "./agentTask";

/** How a turn ended, and what the agent says it used, as an agent that reports tokens answers. */
export type TurnEnded = {
  readonly stopReason: StopReason;
  readonly usage: {
    readonly totalTokens: number;
    readonly inputTokens: number;
    readonly outputTokens: number;
  };
};

/** What the fake agent does with a prompt, talking back to the client as it goes. */
export type Script = (
  client: AgentContext,
  sessionId: string,
  signal: AbortSignal,
  prompt: string,
) => Promise<StopReason | TurnEnded>;

/** What a session's opened with that says who its agent is and what it has. */
export type SessionSetup = Pick<NewSessionRequest, "cwd" | "systemPrompt" | "_meta">;

/** What else the fake agent offers beyond prompts: modes, and picking a session up. */
export type FakeSetup = {
  readonly modes?: { readonly offered: SessionModeState; readonly onSet: (modeId: string) => void };
  /** What its session can be set to, and what it's told; it turns down anything `onSet` throws at. */
  readonly settings?: {
    readonly offered: readonly SessionConfigOption[];
    readonly onSet: (configId: string, value: unknown) => void;
  };
  readonly capabilities?: AgentCapabilities;
  /** Picks the session `sessionId` up, by `session/resume` or `session/load`, failing if it throws. */
  readonly pickUp?: (
    by: "resume" | "load",
    sessionId: string,
    client: AgentContext,
  ) => void | Promise<void>;
  /** Hears what each session was opened with, however it was. */
  readonly onOpen?: (by: "new" | "resume" | "load", params: SessionSetup) => void;
};

/** An ACP agent in the same process, so the client is tested over the real protocol. */
export const fakeAgent = (script: Script, onCancel = vi.fn(), setup: FakeSetup = {}) => {
  const { modes, settings, capabilities, pickUp, onOpen } = setup;

  return agent({ name: "fake" })
    .onRequest(methods.agent.initialize, () => ({
      protocolVersion: PROTOCOL_VERSION,
      authMethods: [],
      agentCapabilities: capabilities,
    }))
    .onRequest(methods.agent.session.resume, async ({ client, params }) => {
      onOpen?.("resume", params);
      await pickUp?.("resume", params.sessionId, client);
      return {};
    })
    .onRequest(methods.agent.session.load, async ({ client, params }) => {
      onOpen?.("load", params);
      await pickUp?.("load", params.sessionId, client);
      return {};
    })
    .onRequest(methods.agent.session.new, ({ params }) => {
      onOpen?.("new", params);
      return {
        sessionId: "session-1",
        modes: modes?.offered ?? null,
        configOptions: settings === undefined ? null : [...settings.offered],
      };
    })
    .onRequest(methods.agent.session.setConfigOption, ({ params }) => {
      settings?.onSet(params.configId, params.value);
      return { configOptions: [...(settings?.offered ?? [])] };
    })
    .onRequest(methods.agent.session.setMode, ({ params }) => {
      modes?.onSet(params.modeId);
      return {};
    })
    .onRequest(methods.agent.session.prompt, ({ client, params, signal }) =>
      script(
        client,
        params.sessionId,
        signal,
        params.prompt.map((block) => (block.type === "text" ? block.text : "")).join(""),
      ).then((ended) => (typeof ended === "string" ? { stopReason: ended } : ended)),
    )
    .onNotification(methods.agent.session.cancel, onCancel);
};

/** The crib's tools, as the terminal hands them to its critter's agent. */
export const cribTools = {
  name: "punktown",
  command: "/usr/bin/node",
  args: ["/punktown/Cli.js", "mcp", "--crib", "c1", "--critter", "burrow"],
  env: [],
};

export const task = (answer: PermissionAnswer = "once", controller = new AbortController()) => {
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
export const step = (client: AgentContext, sessionId: string, title: string, kind?: ToolKind) =>
  client.notify(methods.client.session.update, {
    sessionId,
    update: { sessionUpdate: "tool_call", toolCallId: title, title, kind },
  });

export const say = (client: AgentContext, sessionId: string, text: string) =>
  client.notify(methods.client.session.update, {
    sessionId,
    update: { sessionUpdate: "agent_message_chunk", content: { type: "text", text } },
  });

/** The agent asking the client for permission, as an agent does before it acts. */
export const requestPermission = (client: AgentContext, request: RequestPermissionRequest) =>
  client.request(
    methods.client.session.requestPermission,
    request,
  ) as Promise<RequestPermissionResponse>;

export const permissionOptions: RequestPermissionRequest["options"] = [
  { optionId: "yes", name: "Allow", kind: "allow_once" },
  { optionId: "always", name: "Always", kind: "allow_always" },
  { optionId: "no", name: "Reject", kind: "reject_once" },
];
