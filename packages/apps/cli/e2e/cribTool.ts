import type { McpServer } from "@agentclientprotocol/sdk";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";

/**
 * Uses the crib's own tools as an agent would: over MCP, through the server
 * the terminal handed it. Each of `calls` is made once the last has been
 * answered, and what they said comes back in order.
 */
export const useCribTools = async (
  servers: readonly McpServer[],
  calls: readonly { readonly name: string; readonly arguments: Record<string, unknown> }[],
): Promise<readonly string[]> => {
  const tools = servers.find(({ name }) => name === "punktown");

  if (tools === undefined || !("command" in tools)) {
    return ["I wasn't given the town's tools."];
  }

  const client = new Client({ name: "scripted", version: "1.0.0" });
  const said: string[] = [];

  await client.connect(
    new StdioClientTransport({
      command: tools.command,
      args: [...tools.args],
      env: Object.fromEntries(tools.env.map(({ name, value }) => [name, value])),
    }),
  );

  try {
    for (const call of calls) {
      const { content } = await client.callTool(call);

      said.push(content.map((block) => (block.type === "text" ? block.text : "")).join(""));
    }

    return said;
  } finally {
    await client.close();
  }
};
