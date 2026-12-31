import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

import type { PluginLogin, PluginLogins } from "@punktown/crib/plugins";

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
