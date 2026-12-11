import type { McpServer } from "@agentclientprotocol/sdk";

import type { StoredPlugin } from "../firestore/pluginStore";

/**
 * The crib's plugins as MCP servers for an agent, alongside `taken`, the
 * servers it already has. An agent may tell its servers' tools apart by the
 * servers' names, so a plugin whose name is taken gets a number after it.
 * Nothing is sent but the address: a server that needs signing in asks the
 * agent connecting to it.
 */
export const pluginServers = (
  plugins: readonly StoredPlugin[],
  taken: readonly McpServer[] = [],
): McpServer[] => {
  const names = new Set(taken.map(({ name }) => name));

  return plugins.map(({ name, url }) => {
    let unique = name;

    for (let count = 2; names.has(unique); count += 1) {
      unique = `${name} ${count}`;
    }

    names.add(unique);

    return { type: "http", name: unique, url, headers: [] };
  });
};

/** Whether an agent connects to `server` itself over the network, which not every agent can. */
export const isRemote = (server: McpServer): boolean => {
  return "type" in server && (server.type === "http" || server.type === "sse");
};

/** Which kinds of remote server an agent said, as it started, that it can connect to. */
export type RemoteSupport = { readonly http?: boolean; readonly sse?: boolean } | undefined;

/**
 * The servers an agent can use, and the remote ones it can't, by what it said
 * it supports. An agent handed a kind of server it can't connect to may turn
 * the whole session down, so those are left out rather than passed on.
 */
export const usableServers = (
  servers: readonly McpServer[],
  support: RemoteSupport,
): { readonly usable: McpServer[]; readonly skipped: McpServer[] } => {
  const canUse = (server: McpServer): boolean =>
    !("type" in server) || support?.[server.type] === true;

  return { usable: servers.filter(canUse), skipped: servers.filter((each) => !canUse(each)) };
};
