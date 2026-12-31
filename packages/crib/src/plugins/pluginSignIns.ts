import type { McpServer } from "@agentclientprotocol/sdk";
import { auth, type FetchLike } from "@modelcontextprotocol/client";

import type { SignedIn } from "../agents/crewmate";
import { loginProvider } from "./loginProvider";
import type { PluginLogin, PluginLogins } from "./pluginLogins";

/** A token due to run out this soon is refreshed first, so it doesn't run out mid-task. */
const refreshAheadMs = 5 * 60_000;

/** How long a plugin gets to say whether it needs signing in. */
const askMs = 10_000;

/** The access token in `login`, if there's one that won't run out soon. */
const freshToken = (login: PluginLogin, nowMs: number): string | null => {
  const { tokens, savedAtMs } = login;

  if (tokens === undefined || tokens.access_token.length === 0) {
    return null;
  }

  return tokens.expires_in === undefined ||
    (savedAtMs ?? 0) + tokens.expires_in * 1000 - refreshAheadMs > nowMs
    ? tokens.access_token
    : null;
};

/**
 * Whether the plugin at `url` turns away an agent that hasn't signed in, as
 * MCP says a server needing sign-in does: by answering a first request with
 * 401. Anything else, even failing to answer, counts as not needing it, so
 * the agent tries it as before.
 */
const turnsAway = async (url: string, fetchFn: FetchLike): Promise<boolean> => {
  try {
    const response = await fetchFn(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 0,
        method: "initialize",
        params: {
          protocolVersion: "2025-06-18",
          capabilities: {},
          clientInfo: { name: "punktown", version: "0" },
        },
      }),
      signal: AbortSignal.timeout(askMs),
    });

    await response.body?.cancel();

    return response.status === 401;
  } catch {
    return false;
  }
};

/**
 * Hands agents the plugins this computer is signed in to, with their tokens.
 * PunkTown signs in itself rather than leaving it to each agent, since an
 * agent working through a task has no one to show a sign-in page to, and so
 * every agent gets the same plugins. A plugin that needs signing in and isn't
 * is left out, since an agent can't use it, and said so for the person.
 */
export const createPluginSignIns = (options: {
  readonly logins: PluginLogins;
  readonly now: () => number;
  readonly fetchFn?: FetchLike;
}) => {
  const { logins, now } = options;
  const fetchFn: FetchLike = options.fetchFn ?? fetch;
  const asked = new Map<string, Promise<boolean>>();

  /** Refreshes the plugin's tokens, giving the new access token, or `null` if it needs a fresh sign-in. */
  const refreshed = async (url: string, login: PluginLogin): Promise<string | null> => {
    if (login.tokens?.refresh_token === undefined || login.redirectUrl === undefined) {
      return null;
    }

    let mustSignIn = false;
    const provider = loginProvider(url, logins, {
      redirectUrl: login.redirectUrl,
      onRedirect: () => {
        mustSignIn = true;
      },
      now,
    });

    try {
      const result = await auth(provider, { serverUrl: url, fetchFn });

      return result === "AUTHORIZED" && !mustSignIn
        ? freshToken(await logins.read(url), now())
        : null;
    } catch {
      return null;
    }
  };

  /** The access token to give an agent for `url`, or `null` if there's none to give. */
  const tokenFor = async (url: string): Promise<string | null> => {
    const login = await logins.read(url);

    return login.tokens === undefined
      ? null
      : (freshToken(login, now()) ?? (await refreshed(url, login)));
  };

  /** Whether `url` needs signing in, asked once a terminal session. */
  const needsSignIn = (url: string): Promise<boolean> => {
    const answer = asked.get(url) ?? turnsAway(url, fetchFn);

    asked.set(url, answer);

    return answer;
  };

  return {
    needsSignIn,
    /**
     * `servers` as an agent gets them: the plugins this computer is signed in
     * to with their tokens, the ones that don't need it as they are, and
     * those that need signing in left out.
     */
    async attach(servers: readonly McpServer[]): Promise<SignedIn> {
      const handed = await Promise.all(
        servers.map(async (server) => {
          if (!("type" in server) || (server.type !== "http" && server.type !== "sse")) {
            return { server, left: false };
          }

          const token = await tokenFor(server.url);

          if (token !== null) {
            const headers = [
              ...server.headers.filter(({ name }) => name.toLowerCase() !== "authorization"),
              { name: "Authorization", value: `Bearer ${token}` },
            ];

            return { server: { ...server, headers }, left: false };
          }

          return { server, left: await needsSignIn(server.url) };
        }),
      );

      return {
        servers: handed.filter(({ left }) => !left).map(({ server }) => server),
        needSignIn: handed.filter(({ left }) => left).map(({ server }) => server),
      };
    },
  };
};

/** Hands agents the plugins this computer is signed in to: `createPluginSignIns`. */
export type PluginSignIns = ReturnType<typeof createPluginSignIns>;
