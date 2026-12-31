import type { McpServer } from "@agentclientprotocol/sdk";

import { pluginServers } from "@punktown/crib/agents";
import type { StoredPlugin } from "@punktown/crib/firestore";
import type { PluginLogins } from "@punktown/crib/plugins";

/** What `punktown plugins` was asked to do. */
export type PluginsAction =
  | { readonly action: "list" }
  | { readonly action: "signIn" | "signOut"; readonly plugin: string };

/** What the plugins commands reach outside themselves, so tests can stand in for each. */
export type PluginsCommandServices = {
  /** Their cribs' plugins, or why they can't be read: not signed in to PunkTown, or in no crib. */
  readonly plugins: () => Promise<readonly StoredPlugin[] | string>;
  readonly logins: PluginLogins;
  /** Whether a plugin this computer isn't signed in to turns agents away without it. */
  readonly needsSignIn: (url: string) => Promise<boolean>;
  /** Signs this computer in to the plugin at `url`, sending the person to `open`. */
  readonly signIn: (url: string, open: (authorizationUrl: string) => void) => Promise<void>;
  readonly openInBrowser: (url: string) => void;
  readonly print: (line: string) => void;
};

/** The plugin an agent knows as `name`, matched by its name or address, as the terminal said it. */
const pluginCalled = <Server extends McpServer & { readonly url: string }>(
  servers: readonly Server[],
  name: string,
): Server | undefined => {
  const wanted = name.trim().toLowerCase();

  return servers.find(
    (server) => server.name.toLowerCase() === wanted || server.url.toLowerCase() === wanted,
  );
};

/**
 * `punktown plugins`: the plugins of every crib they're in, which this computer is signed in to
 * and which need it, and signing in to or out of one. A sign-in is this
 * computer's own, kept here: everyone in the crib signs in for themselves,
 * on each computer whose agents use the plugin.
 */
export const runPluginsCommand = async (
  command: PluginsAction,
  services: PluginsCommandServices,
): Promise<number> => {
  const { logins, print } = services;
  const plugins = await services.plugins();

  if (typeof plugins === "string") {
    print(plugins);
    return 1;
  }

  const servers = pluginServers(plugins).filter(
    (server): server is McpServer & { url: string } => "url" in server,
  );

  if (command.action === "list") {
    if (servers.length === 0) {
      print(
        "Your towns have no plugins yet: add one from the web app's Options, on the Plugins page.",
      );
      return 0;
    }

    for (const server of servers) {
      const signedIn = (await logins.read(server.url)).tokens !== undefined;
      const state = signedIn
        ? "signed in on this computer"
        : (await services.needsSignIn(server.url))
          ? `needs signing in: punktown plugins sign-in "${server.name}"`
          : "needs no sign-in";

      print(`${server.name}  ${server.url}  ${state}`);
    }

    return 0;
  }

  const server = pluginCalled(servers, command.plugin);

  if (server === undefined) {
    print(`None of your towns has a plugin called ${command.plugin}: punktown plugins lists them.`);
    return 1;
  }

  if (command.action === "signOut") {
    await logins.forget(server.url);
    print(`Signed out of ${server.name} on this computer.`);
    return 0;
  }

  await services.signIn(server.url, (authorizationUrl) => {
    print(`Sign in to ${server.name} in your browser. If it doesn't open, go to:`);
    print(authorizationUrl);
    services.openInBrowser(authorizationUrl);
  });
  print(`Signed in to ${server.name}. Agents on this computer use it from their next task.`);

  return 0;
};
