import type { McpServer } from "@agentclientprotocol/sdk";

import { useCribTools } from "./cribTool.ts";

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
  const said = await useCribTools(servers, [
    {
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
    },
  ]);

  return said.join("");
};
