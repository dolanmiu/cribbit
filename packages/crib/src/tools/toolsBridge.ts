import type { McpServer as AgentServer } from "@agentclientprotocol/sdk";

import type { LineTransport } from "./lineTransport";

/** Where a runner listens for its agent's bridge, on this computer, and what lets the bridge in. */
export type ToolsDoor = {
  readonly port: number;
  /** A one-off secret the bridge says first, so nothing else on the computer can use the tools. */
  readonly token: string;
};

/**
 * Where the bridge finds its token: its environment rather than its
 * arguments, which anyone on the computer can list.
 */
export const toolsTokenVariable = "PUNKTOWN_TOOLS_TOKEN";

/**
 * The bridge itself, which Node runs with `-e`: it connects to the runner on
 * this computer, says the token, and then pipes the agent's MCP messages to
 * the runner and the runner's back. It goes once the agent closes its input
 * or the runner closes the connection. One line, so no system's quoting of
 * arguments has a line break to trip on.
 */
const bridgeScript = [
  "const socket = require('node:net').connect(Number(process.argv[1]), '127.0.0.1', () => {",
  `socket.write(process.env.${toolsTokenVariable} + '\\n');`,
  "process.stdin.pipe(socket);",
  "});",
  "socket.pipe(process.stdout);",
  "socket.on('error', () => process.exit(1));",
  "socket.on('close', () => process.stdin.destroy());",
].join(" ");

/**
 * Tools a runner hosts, as an MCP server called `name` an agent starts for
 * itself: a small bridge, run by `node`, to the runner behind `door`. Every
 * ACP agent can start a server over stdio, so this reaches all of them, and
 * every agent PunkTown starts needs Node already, since `npx` starts it. The
 * tools stay in the runner, so they write as whoever runs it, over the
 * connection it already has, and know which critter they work for.
 */
export const toolsBridge = (name: string, node: string, door: ToolsDoor): AgentServer => {
  return {
    name,
    command: node,
    args: ["-e", bridgeScript, String(door.port)],
    env: [{ name: toolsTokenVariable, value: door.token }],
  };
};

/** Tools as a runner hosts them for its agent, and how to stop hosting them. */
export type HostedTools = {
  /** What to give the agent so it reaches them. */
  readonly servers: readonly AgentServer[];
  /** Hangs up on every agent still connected, and stops listening. */
  readonly stop: () => Promise<void>;
};

/** An MCP server a runner hosts, as far as hosting it goes. */
export type HostableServer = { readonly connect: (transport: LineTransport) => Promise<void> };

/**
 * Hosts an MCP server on this computer for a runner's agents, which know it
 * as `name`, made afresh for each that connects. The terminal and the desktop
 * app each listen their own way.
 */
export type HostTools = (name: string, makeServer: () => HostableServer) => Promise<HostedTools>;
