import type { McpServer } from "@agentclientprotocol/sdk";
import {
  Client,
  type FetchLike,
  StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";
import { Server } from "@modelcontextprotocol/server";

import type { PluginPiece } from "@punktown/models";

import type { ToolErrands } from "../agents/errands";
import type { HostTools } from "../tools/toolsBridge";
import { problemIn } from "../tools/withErrands";

/** A plugin as an agent would be given it, signed in to, and where its tools are used. */
export type PlacedPlugin = { readonly server: McpServer; readonly piece: PluginPiece };

/** The plugins as the runner passes them on to one task's agent. */
export type PluginRelay = {
  /** What to give the agent so it reaches each plugin through its critter. */
  readonly servers: readonly McpServer[];
  /** Why each plugin that couldn't be reached was left out, for the person whose agent it is. */
  readonly problems: readonly string[];
  /** Hangs up on the plugins, and stops passing them on. */
  readonly stop: () => Promise<void>;
};

/**
 * Passes the crib's plugins on to an agent through its critter, which walks
 * to the piece each belongs at before its tool is used.
 */
export type RelayPlugins = (
  plugins: readonly PlacedPlugin[],
  errands: ToolErrands,
) => Promise<PluginRelay>;

/** How long a plugin gets to answer and list its tools before a task starts without it. */
const answerMs = 15_000;

/** How long a plugin's tool may run without a word before it's given up on. */
const quietMs = 5 * 60_000;

/** The longest a plugin's tool may run, however much it has to say. */
const longestMs = 30 * 60_000;

const messageOf = (error: unknown): string => {
  return error instanceof Error ? error.message : String(error);
};

/** `list_events` as people read it, where a tool has no title of its own: "List events". */
const inWords = (name: string): string => {
  const words = name
    .replace(/([a-z\d])([A-Z])/g, "$1 $2")
    .replace(/[_\-./\s]+/g, " ")
    .trim()
    .toLowerCase();

  return words.charAt(0).toUpperCase() + words.slice(1);
};

/** Connects to a plugin and hosts it again on this computer, its tools used through `errands`. */
const relay = async (
  { server, piece }: PlacedPlugin & { readonly server: Extract<McpServer, { url: string }> },
  errands: ToolErrands,
  host: HostTools,
  fetchFn: FetchLike,
) => {
  const { name, url, headers } = server;
  const client = new Client({ name: "punktown", version: "1.0.0" });
  const transport = new StreamableHTTPClientTransport(new URL(url), {
    fetch: fetchFn,
    requestInit: {
      headers: Object.fromEntries(headers.map((header) => [header.name, header.value])),
    },
  });

  try {
    await client.connect(transport, { timeout: answerMs });

    const { tools } = await client.listTools(undefined, { timeout: answerMs });
    const titles = new Map(
      tools.map((tool) => [tool.name, tool.title ?? tool.annotations?.title ?? inWords(tool.name)]),
    );
    const makeServer = (): Server => {
      const passedOn = new Server(
        { name, version: "1.0.0" },
        { capabilities: { tools: {} }, instructions: client.getInstructions() },
      );

      passedOn.setRequestHandler("tools/list", () => ({ tools }));
      passedOn.setRequestHandler("tools/call", ({ params }, { mcpReq }) =>
        errands.run(
          `${name}: ${titles.get(params.name) ?? inWords(params.name)}`,
          mcpReq.signal,
          async (signal) => {
            await errands.goTo({ kind: piece });

            return client.request(
              {
                method: "tools/call",
                params: { name: params.name, arguments: params.arguments ?? {} },
              },
              {
                signal,
                timeout: quietMs,
                maxTotalTimeout: longestMs,
                resetTimeoutOnProgress: true,
                onprogress: () => {},
              },
            );
          },
          problemIn,
        ),
      );

      return passedOn;
    };
    const hosted = await host(name, makeServer);

    return {
      servers: hosted.servers,
      stop: async () => {
        await hosted.stop();
        await client.close();
      },
    };
  } catch (error) {
    await client.close().catch(() => {});
    throw error;
  }
};

/**
 * Passes plugins on to agents through their critters. An agent handed a
 * plugin's own address would use its tools behind its critter's back, and
 * nothing in the meadow would show it, so the runner connects to the plugin
 * itself and hosts what it offers, as it does the crib's tools. The plugins'
 * tokens then stay with the runner too, and an agent that can't connect to a
 * remote server gets them all the same.
 *
 * A plugin that doesn't answer is left out, saying so, rather than keeping
 * the task waiting.
 */
export const createPluginRelay = (options: {
  readonly host: HostTools;
  readonly fetchFn?: FetchLike;
}): RelayPlugins => {
  const { host } = options;
  const fetchFn: FetchLike = options.fetchFn ?? fetch;

  return async (plugins, errands) => {
    const reached = await Promise.all(
      plugins.map(async ({ server, piece }) => {
        if (!("url" in server)) {
          return { problem: `${server.name} has no address to reach it at.` };
        }

        try {
          return await relay({ server, piece }, errands, host, fetchFn);
        } catch (error) {
          return {
            problem: `Couldn't reach ${server.name}, so it's left out: ${messageOf(error)}`,
          };
        }
      }),
    );
    const passedOn = reached.flatMap((each) => ("problem" in each ? [] : [each]));

    return {
      servers: passedOn.flatMap(({ servers }) => servers),
      problems: reached.flatMap((each) => ("problem" in each ? [each.problem] : [])),
      stop: async () => {
        await Promise.all(passedOn.map(({ stop }) => stop().catch(() => {})));
      },
    };
  };
};
