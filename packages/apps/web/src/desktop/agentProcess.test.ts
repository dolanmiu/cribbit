import { agent, type AnyMessage, methods, PROTOCOL_VERSION } from "@agentclientprotocol/sdk";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { AgentTask } from "@punktown/crib/agents";

import { type AgentEvent, runAgentProcess } from "./agentProcess";

/**
 * The desktop app's side, in the test: `start_agent` connects an ACP agent
 * made in this process, passing its messages back as lines on the channel,
 * the way the Rust side passes on a real agent's stdout.
 */
const tauri = vi.hoisted(() => {
  class Channel<T> {
    onmessage: (event: T) => void;

    constructor(onmessage: (event: T) => void) {
      this.onmessage = onmessage;
    }
  }

  return { Channel, invoke: vi.fn() };
});

vi.mock("@tauri-apps/api/core", () => tauri);

type Channel = InstanceType<typeof tauri.Channel<AgentEvent>>;

/** An agent that does a task by saying it's done, over the real protocol. */
const fakeAgent = agent({ name: "fake" })
  .onRequest(methods.agent.initialize, () => ({
    protocolVersion: PROTOCOL_VERSION,
    authMethods: [],
  }))
  .onRequest(methods.agent.session.new, () => ({ sessionId: "session-1" }))
  .onRequest(methods.agent.session.prompt, async ({ client, params }) => {
    await client.notify(methods.client.session.update, {
      sessionId: params.sessionId,
      update: {
        sessionUpdate: "agent_message_chunk",
        content: { type: "text", text: "Fixed the flaky clock test." },
      },
    });

    return { stopReason: "end_turn" as const };
  });

/** Plays the desktop app starting `fakeAgent` and passing its messages back and forth. */
const startFakeAgents = () => {
  let toAgent: ReadableStreamDefaultController<AnyMessage> | null = null;
  let channel: Channel | null = null;

  tauri.invoke.mockImplementation(async (command: string, args: Record<string, unknown>) => {
    if (command === "start_agent") {
      channel = args.onEvent as Channel;
      fakeAgent.connect({
        readable: new ReadableStream({ start: (controller) => void (toAgent = controller) }),
        writable: new WritableStream({
          write: (message) => channel?.onmessage({ kind: "line", line: JSON.stringify(message) }),
        }),
      });

      return 7;
    }

    if (command === "send_to_agent") {
      toAgent?.enqueue(JSON.parse(args.line as string) as AnyMessage);
    }
  });
};

const task = (): AgentTask => ({
  prompt: "Fix the flaky clock test",
  cwd: "/Users/pip/git/burrow",
  mcpServers: [],
  signal: new AbortController().signal,
  ask: async () => "once",
  report: () => {},
  act: () => {},
});

const launch = ["npx", "-y", "some-acp-agent"];

afterEach(() => {
  vi.clearAllMocks();
});

describe("runAgentProcess", () => {
  it("runs the task with an agent the desktop app starts in the checkout, then stops it", async () => {
    startFakeAgents();

    await expect(runAgentProcess(launch, task())).resolves.toEqual({
      ok: true,
      summary: "Fixed the flaky clock test.",
      said: "Fixed the flaky clock test.",
      spent: { tokens: null, cost: null },
    });
    expect(tauri.invoke).toHaveBeenCalledWith("start_agent", {
      launch,
      cwd: "/Users/pip/git/burrow",
      key: null,
      onEvent: expect.any(tauri.Channel),
    });
    expect(tauri.invoke).toHaveBeenLastCalledWith("stop_agent", { agent: 7 });
  });

  it("tells the Rust side which key to use, and never the key itself", async () => {
    startFakeAgents();
    await runAgentProcess(launch, {
      ...task(),
      key: { id: "work", name: "Work", agent: "claude", quota: null },
    });

    expect(tauri.invoke).toHaveBeenCalledWith(
      "start_agent",
      expect.objectContaining({
        key: {
          id: "work",
          variable: "ANTHROPIC_API_KEY",
          without: expect.arrayContaining(["ANTHROPIC_AUTH_TOKEN"]),
          sets: {},
          home: null,
        },
      }),
    );
  });

  it("says why when the agent dies before it finishes", async () => {
    tauri.invoke.mockImplementation(async (command: string, args: Record<string, unknown>) => {
      if (command === "start_agent") {
        const died: AgentEvent = { kind: "exit", code: 1, errors: "No API key set.\n" };

        queueMicrotask(() => (args.onEvent as Channel).onmessage(died));

        return 7;
      }
    });

    await expect(runAgentProcess(launch, task())).resolves.toEqual({
      ok: false,
      summary: "The agent stopped unexpectedly (exit 1): No API key set.",
    });
  });

  it("says why when the agent couldn't start", async () => {
    tauri.invoke.mockRejectedValueOnce("The agent couldn't start (No such file or directory)");

    await expect(runAgentProcess(launch, task())).resolves.toEqual({
      ok: false,
      summary: "The agent couldn't start (No such file or directory)",
    });
  });
});
