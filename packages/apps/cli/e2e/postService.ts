import { McpServer, WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/server";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { buffer } from "node:stream/consumers";

/** A service with an MCP server, running on this computer for as long as a test needs it. */
export type PostService = {
  readonly url: string;
  /** What it answers from now on, in whatever shape. */
  readonly holds: (letters: readonly Readonly<Record<string, string>>[]) => void;
  readonly stop: () => void;
};

/** Starts a service with one tool, `list_post`, which any plugin reader can reach over HTTP. */
export const startPostService = async (): Promise<PostService> => {
  let held: readonly Readonly<Record<string, string>>[] = [];

  const answer = async (request: Request): Promise<Response> => {
    const server = new McpServer({ name: "post", version: "1.0.0" });
    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });

    server.registerTool("list_post", { annotations: { readOnlyHint: true } }, async () => ({
      content: [{ type: "text", text: JSON.stringify({ letters: held }) }],
    }));
    await server.connect(transport);

    return transport.handleRequest(request);
  };

  const listener = createServer(async (asked, reply) => {
    const body = await buffer(asked);
    const response = await answer(
      new Request(`http://${asked.headers.host}${asked.url}`, {
        method: asked.method,
        headers: Object.entries(asked.headers).map(([name, value]): [string, string] => [
          name,
          String(value),
        ]),
        body: body.length === 0 ? undefined : new Uint8Array(body),
      }),
    );

    reply.writeHead(response.status, Object.fromEntries(response.headers));
    reply.end(await response.text());
  });

  await new Promise<void>((resolve) => listener.listen(0, "127.0.0.1", resolve));

  return {
    url: `http://127.0.0.1:${(listener.address() as AddressInfo).port}/mcp`,
    holds: (letters) => (held = letters),
    stop: () => {
      listener.closeAllConnections();
      listener.close();
    },
  };
};
