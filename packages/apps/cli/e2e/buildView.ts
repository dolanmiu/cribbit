import type { McpServer } from "@agentclientprotocol/sdk";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";

/** How every task about a view names its piece, and what comes after it. */
const aboutView = /^.*with show_view \(piece ([^)]+)\): (.*)$/m;

/** Whether a prompt is a task to build a view or mend one. */
export const isAboutView = (prompt: string): boolean => aboutView.test(prompt);

/**
 * Builds the view a task asks for with the crib's own tools, as an agent
 * would: over MCP, through the server the terminal handed it. Asked to mend
 * one, it reads the letters by the name they go by now, `heading`. Gives what
 * the tool said.
 */
export const buildView = async (prompt: string, servers: readonly McpServer[]): Promise<string> => {
  const [line = "", furnitureId = "", asked = ""] = aboutView.exec(prompt) ?? [];
  const field = line.includes("Mend the view") ? "heading" : "subject";
  const tools = servers.find(({ name }) => name === "cribbit");

  if (tools === undefined || !("command" in tools)) {
    return "I wasn't given the crib's tools.";
  }

  const client = new Client({ name: "scripted", version: "1.0.0" });

  await client.connect(
    new StdioClientTransport({
      command: tools.command,
      args: [...tools.args],
      env: Object.fromEntries(tools.env.map(({ name, value }) => [name, value])),
    }),
  );

  try {
    const { content } = await client.callTool({
      name: "show_view",
      arguments: {
        furniture_id: furnitureId,
        asked,
        view: {
          title: "The post",
          everyMinutes: 60,
          sources: { post: { plugin: "Post", tool: "list_post" } },
          glance: { hook: "unread", data: "$count(post.letters)" },
          blocks: [{ kind: "list", data: `{ "items": post.letters.{ "title": ${field} } }` }],
        },
      },
    });

    return content.map((block) => (block.type === "text" ? block.text : "")).join("");
  } finally {
    await client.close();
  }
};
