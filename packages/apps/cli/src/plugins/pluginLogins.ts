import type {
  OAuthDiscoveryState,
  StoredOAuthClientInformation,
  StoredOAuthTokens,
} from "@modelcontextprotocol/client";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

/**
 * What this computer holds to sign its agents in to one plugin: how Cribbit
 * registered with the plugin's sign-in server, where that server is, the
 * tokens it gave, and, while a sign-in is under way, its PKCE verifier.
 */
export type PluginLogin = {
  readonly client?: StoredOAuthClientInformation;
  readonly redirectUrl?: string;
  readonly discovery?: OAuthDiscoveryState;
  readonly tokens?: StoredOAuthTokens;
  /** When the tokens were saved, so their `expires_in` can be counted from it. */
  readonly savedAtMs?: number;
  readonly codeVerifier?: string;
};

/** The plugin sign-ins kept on this computer, by each plugin's address. */
export type PluginLogins = {
  read(url: string): Promise<PluginLogin>;
  /** Changes one plugin's sign-in, read fresh so a sign-in from another terminal isn't lost. */
  update(url: string, change: (login: PluginLogin) => PluginLogin): Promise<void>;
  /** Forgets this computer's sign-in to one plugin. */
  forget(url: string): Promise<void>;
  /** Forgets every plugin sign-in, as signing the terminal out does. */
  forgetAll(): Promise<void>;
};

/** The file plugin sign-ins are kept in, beside the terminal's own session. */
export const pluginLoginsFile = (configDir: string): string => {
  return join(configDir, "plugin-logins.json");
};

const readAll = async (path: string): Promise<Record<string, PluginLogin>> => {
  try {
    return JSON.parse(await readFile(path, "utf8")) as Record<string, PluginLogin>;
  } catch {
    return {};
  }
};

const writeAll = async (path: string, all: Record<string, PluginLogin>): Promise<void> => {
  const next = `${path}.${process.pid}.tmp`;

  await mkdir(dirname(path), { recursive: true, mode: 0o700 });
  await writeFile(next, JSON.stringify(all), { mode: 0o600 });
  await rename(next, path);
};

/**
 * Keeps plugin sign-ins in the file at `path`, readable only by its owner.
 * They're tokens to the person's accounts elsewhere, so they never leave this
 * computer: the crib holds only each plugin's address. Each write goes to a
 * new file that then takes the old one's place, so a terminal reading it
 * never sees half of one.
 */
export const pluginLogins = (path: string): PluginLogins => {
  return {
    async read(url) {
      return (await readAll(path))[url] ?? {};
    },
    async update(url, change) {
      const all = await readAll(path);

      await writeAll(path, { ...all, [url]: change(all[url] ?? {}) });
    },
    async forget(url) {
      const all = await readAll(path);

      await writeAll(path, Object.fromEntries(Object.entries(all).filter(([at]) => at !== url)));
    },
    async forgetAll() {
      await rm(path, { force: true });
    },
  };
};
