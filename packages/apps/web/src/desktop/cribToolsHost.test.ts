import { McpServer } from "@modelcontextprotocol/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { toolsTokenVariable } from "@punktown/crib/tools";

import { hostTools, type ToolsEvent } from "./cribToolsHost";

/**
 * The desktop app's side, in the test: `open_crib_tools` hands over the
 * channel the door's events come back on, and each line the window sends an
 * agent is kept, as the Rust side would write it to the agent's bridge.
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

type Channel = InstanceType<typeof tauri.Channel<ToolsEvent>>;

/** Tools with one tool in, to see a call go through and come back. */
const echoTools = (): McpServer => {
  const server = new McpServer({ name: "punktown", version: "1.0.0" });

  server.registerTool(
    "echo",
    { inputSchema: z.object({ said: z.string() }) },
    async ({ said }) => ({ content: [{ type: "text", text: said }] }),
  );

  return server;
};

/** Plays the desktop app opening door 3 and passing lines between the window and an agent. */
const openDoor = () => {
  let channel: Channel | null = null;
  const sent: { connection: number; message: { id?: number } }[] = [];

  tauri.invoke.mockImplementation(async (command: string, args: Record<string, unknown>) => {
    if (command === "open_crib_tools") {
      channel = args.onEvent as Channel;

      return { door: 3, port: 4567, token: "secret", node: "/usr/local/bin/node" };
    }

    if (command === "send_to_crib_tools") {
      sent.push({
        connection: args.connection as number,
        message: JSON.parse(args.line as string) as { id?: number },
      });
    }
  });

  const agentSays = (connection: number, message: Record<string, unknown>) =>
    channel?.onmessage({
      kind: "line",
      connection,
      line: JSON.stringify({ jsonrpc: "2.0", ...message }),
    });
  const replyTo = async (id: number) => {
    await vi.waitFor(() => expect(sent.some(({ message }) => message.id === id)).toBe(true));

    return sent.find(({ message }) => message.id === id);
  };

  return { event: (event: ToolsEvent) => channel?.onmessage(event), agentSays, replyTo };
};

afterEach(() => {
  tauri.invoke.mockReset();
});

describe("hostTools", () => {
  it("gives the agent a bridge to the desktop app's door", async () => {
    openDoor();

    const hosted = await hostTools("punktown", echoTools);

    expect(hosted.servers).toEqual([
      {
        name: "punktown",
        command: "/usr/local/bin/node",
        args: ["-e", expect.any(String), "4567"],
        env: [{ name: toolsTokenVariable, value: "secret" }],
      },
    ]);
  });

  it("serves the crib's tools to each agent the desktop app lets in", async () => {
    const door = openDoor();

    await hostTools("punktown", echoTools);
    door.event({ kind: "open", connection: 1 });
    door.agentSays(1, {
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-06-18",
        capabilities: {},
        clientInfo: { name: "test agent", version: "1" },
      },
    });

    expect(await door.replyTo(1)).toMatchObject({ connection: 1 });

    door.agentSays(1, { method: "notifications/initialized" });
    door.agentSays(1, {
      id: 2,
      method: "tools/call",
      params: { name: "echo", arguments: { said: "hello from the meadow" } },
    });

    expect(await door.replyTo(2)).toMatchObject({
      connection: 1,
      message: { result: { content: [{ type: "text", text: "hello from the meadow" }] } },
    });
    expect(tauri.invoke).toHaveBeenCalledWith(
      "send_to_crib_tools",
      expect.objectContaining({ door: 3 }),
    );
  });

  it("closes the door when it stops", async () => {
    openDoor();

    const hosted = await hostTools("punktown", echoTools);

    await hosted.stop();

    expect(tauri.invoke).toHaveBeenCalledWith("close_crib_tools", { door: 3 });
  });
});
