// @vitest-environment node
import { McpServer } from "@modelcontextprotocol/server";
import { spawn } from "node:child_process";
import { connect } from "node:net";
import { createInterface } from "node:readline";
import { afterEach, describe, expect, it } from "vitest";
import { z } from "zod";

import { toolsBridge } from "@punktown/crib/tools";

import { listenForTools, type ToolsListener } from "./toolsListener";

const listeners: ToolsListener[] = [];

afterEach(async () => {
  await Promise.all(listeners.splice(0).map((listener) => listener.stop()));
});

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

const listen = async (): Promise<ToolsListener> => {
  const listener = await listenForTools(echoTools);

  listeners.push(listener);

  return listener;
};

/** Starts the bridge an agent would, and talks MCP to the tools through it. */
const startBridge = (listener: ToolsListener) => {
  const { command, args, env } = toolsBridge("punktown", process.execPath, listener) as {
    command: string;
    args: string[];
    env: { name: string; value: string }[];
  };
  const bridge = spawn(command, args, {
    env: { ...process.env, ...Object.fromEntries(env.map(({ name, value }) => [name, value])) },
  });
  const replies = new Map<number, (reply: unknown) => void>();

  createInterface({ input: bridge.stdout }).on("line", (line) => {
    const reply = JSON.parse(line) as { id: number };

    replies.get(reply.id)?.(reply);
  });

  const request = (id: number, method: string, params: Record<string, unknown>) =>
    new Promise<unknown>((resolve) => {
      replies.set(id, resolve);
      bridge.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`);
    });
  const exited = new Promise<number | null>((resolve) => bridge.on("exit", resolve));

  return { bridge, request, exited };
};

describe("listenForTools", () => {
  it("serves the town's tools to the bridge an agent starts", async () => {
    const listener = await listen();
    const { bridge, request, exited } = startBridge(listener);

    await request(1, "initialize", {
      protocolVersion: "2025-06-18",
      capabilities: {},
      clientInfo: { name: "test agent", version: "1" },
    });
    bridge.stdin.write(
      `${JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" })}\n`,
    );

    expect(
      await request(2, "tools/call", {
        name: "echo",
        arguments: { said: "hello from the meadow" },
      }),
    ).toMatchObject({ result: { content: [{ type: "text", text: "hello from the meadow" }] } });

    bridge.stdin.end();

    expect(await exited).toBe(0);
  });

  it("turns away a connection that doesn't say the token", async () => {
    const listener = await listen();
    const socket = connect(listener.port, "127.0.0.1");
    const closed = new Promise<string>((resolve) => {
      let heard = "";

      socket.on("data", (chunk) => (heard += String(chunk)));
      socket.on("close", () => resolve(heard));
    });

    socket.write("not-the-token\n");
    socket.write(
      `${JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} })}\n`,
    );

    expect(await closed).toBe("");
  });

  it("hangs up on the bridge when the terminal stops hosting the tools", async () => {
    const listener = await listen();
    const { request, exited } = startBridge(listener);

    await request(1, "initialize", {
      protocolVersion: "2025-06-18",
      capabilities: {},
      clientInfo: { name: "test agent", version: "1" },
    });
    await listener.stop();

    expect(await exited).toBe(0);
  });
});
