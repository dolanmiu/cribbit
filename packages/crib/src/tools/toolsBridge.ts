import type { McpServer as AgentServer } from "@agentclientprotocol/sdk";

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
export const toolsTokenVariable = "CRIBBIT_TOOLS_TOKEN";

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
 * The crib's tools as an MCP server an agent starts for itself: a small
 * bridge, run by `node`, to the runner that hosts them behind `door`. Every
 * ACP agent can start a server over stdio, so this reaches all of them, and
 * every agent Cribbit starts needs Node already, since `npx` starts it. The
 * tools stay in the runner, so they write as whoever runs it, over the
 * connection it already has, and know which critter they work for.
 */
export const toolsBridge = (node: string, door: ToolsDoor): AgentServer => {
  return {
    name: "cribbit",
    command: node,
    args: ["-e", bridgeScript, String(door.port)],
    env: [{ name: toolsTokenVariable, value: door.token }],
  };
};

/** The crib's tools as a runner hosts them for its agent, and how to stop hosting them. */
export type HostedTools = {
  /** What to give the agent so it reaches them. */
  readonly servers: readonly AgentServer[];
  /** Hangs up on every agent still connected, and stops listening. */
  readonly stop: () => Promise<void>;
};
