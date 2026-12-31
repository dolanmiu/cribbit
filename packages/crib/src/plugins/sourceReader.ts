import type { McpServer } from "@agentclientprotocol/sdk";
import {
  Client,
  type FetchLike,
  StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";

import type { SignedIn } from "../agents/crewmate";
import { pluginServers } from "../agents/pluginServers";
import type { StoredPlugin } from "../firestore/pluginStore";
import { ownTimeZone } from "../timeZone";
import type { SourceAnswers } from "../views/readView";
import { fillArguments, type ReadingMoment } from "../views/sourceArguments";
import { SourceTrouble } from "../views/sourceTrouble";
import type { ViewSource, ViewSpec } from "../views/viewSpec";
import { type ListedTool, onlyReads } from "./readingTools";
import { dataIn, type ToolResult, wordsIn } from "./toolAnswer";

/** How long a plugin gets to answer each thing asked of it, before a reading gives up. */
const answerMs = 30_000;

/** The most one tool may answer with, in characters: a view is a glance, not a copy. */
const longestAnswer = 2_000_000;

/** Reads what `spec`'s sources answer from the crib's `plugins`, or the page `older` names. */
export type ReadPlugins = (
  plugins: readonly StoredPlugin[],
  spec: ViewSpec,
  older?: string,
) => Promise<SourceAnswers>;

const messageOf = (error: unknown): string => {
  return error instanceof Error ? error.message : String(error);
};

const sameName = (a: string, b: string): boolean => {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
};

type NamedSource = readonly [name: string, source: ViewSource];

const checkTool = (plugin: string, tool: string, listed: readonly ListedTool[]): void => {
  const found = listed.find(({ name }) => name === tool);

  if (found === undefined) {
    throw new SourceTrouble("changed", `${plugin} has no tool called ${tool}.`);
  }

  if (!onlyReads(plugin, found)) {
    throw new SourceTrouble(
      "changed",
      `A view may only use tools that read, and ${plugin} doesn't say ${tool} does.`,
    );
  }
};

/** Asks one plugin for everything a view wants of it, over one connection. */
const askPlugin = async (
  server: Extract<McpServer, { url: string }>,
  sources: readonly NamedSource[],
  moment: ReadingMoment,
  fetchFn: FetchLike,
): Promise<SourceAnswers> => {
  const { name, url, headers } = server;
  const client = new Client({ name: "punktown", version: "1.0.0" });
  const transport = new StreamableHTTPClientTransport(new URL(url), {
    fetch: fetchFn,
    requestInit: {
      headers: Object.fromEntries(headers.map((header) => [header.name, header.value])),
    },
  });
  const ask = async ({ tool, arguments: given }: ViewSource): Promise<unknown> => {
    const result = (await client.request(
      { method: "tools/call", params: { name: tool, arguments: fillArguments(given, moment) } },
      { timeout: answerMs },
    )) as ToolResult;

    if (result.isError === true) {
      throw new SourceTrouble("changed", `${name}'s ${tool} said: ${wordsIn(result)}`);
    }

    const answer = dataIn(result);

    if ((JSON.stringify(answer) ?? "").length > longestAnswer) {
      throw new SourceTrouble("changed", `${name}'s ${tool} answers with too much: ask for less.`);
    }

    return answer;
  };

  try {
    await client.connect(transport, { timeout: answerMs });

    const { tools } = await client.listTools(undefined, { timeout: answerMs });

    sources.forEach(([, { tool }]) => checkTool(name, tool, tools));

    return Object.fromEntries(
      await Promise.all(sources.map(async ([key, source]) => [key, await ask(source)] as const)),
    );
  } finally {
    await client.close().catch(() => {});
  }
};

/**
 * Reads a view's sources from this computer, with no AI: it signs in to the
 * plugins the view names as the person here, and calls the tools its recipe
 * says, as long as each only reads. It runs unwatched every few minutes, so
 * a tool that could change something is refused however the recipe got it.
 */
export const createSourceReader = (options: {
  readonly signIntoPlugins: (servers: readonly McpServer[]) => Promise<SignedIn>;
  readonly fetchFn?: FetchLike;
  readonly now?: () => number;
  readonly timeZone?: () => string;
}): ReadPlugins => {
  const { signIntoPlugins, now = Date.now, timeZone = ownTimeZone } = options;
  const fetchFn: FetchLike = options.fetchFn ?? fetch;

  return async (plugins, spec, older) => {
    const moment = { nowMs: now(), timeZone: timeZone(), older };
    const known = pluginServers(plugins);
    const wanted = new Map<McpServer, NamedSource[]>();

    for (const [key, source] of Object.entries(spec.sources)) {
      const server = known.find(({ name }) => sameName(name, source.plugin));

      if (server === undefined) {
        throw new SourceTrouble("unreachable", `The town has no plugin called ${source.plugin}.`);
      }

      wanted.set(server, [...(wanted.get(server) ?? []), [key, source]]);
    }

    const { servers, needSignIn } = await signIntoPlugins([...wanted.keys()]);

    if (needSignIn.length > 0) {
      throw new SourceTrouble(
        "unreachable",
        `The computer that reads this needs signing in to ${needSignIn.map(({ name }) => name).join(" and ")}.`,
      );
    }

    const answers = await Promise.all(
      [...wanted].map(async ([{ name }, sources]) => {
        const server = servers.find((each) => each.name === name);

        if (server === undefined || !("url" in server)) {
          throw new SourceTrouble("unreachable", `${name} has no address to reach it at.`);
        }

        try {
          return await askPlugin(server, sources, moment, fetchFn);
        } catch (error) {
          throw error instanceof SourceTrouble
            ? error
            : new SourceTrouble("unreachable", `Couldn't reach ${name}: ${messageOf(error)}`);
        }
      }),
    );

    return Object.assign({}, ...answers) as SourceAnswers;
  };
};
