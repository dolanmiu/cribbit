import { invoke } from "@tauri-apps/api/core";

import type { PluginLogin, PluginLogins, PluginSignIns } from "@cribbit/crib/plugins";

import type { ThisComputer } from "../checkouts/thisComputer";

type AllLogins = Readonly<Record<string, PluginLogin>>;

/** Every sign-in kept, read fresh, so one a terminal made meanwhile isn't lost. */
const readAll = async (): Promise<AllLogins> => {
  const text = await invoke<string | null>("read_plugin_logins");

  try {
    const all: unknown = text === null ? {} : JSON.parse(text);

    return typeof all === "object" && all !== null ? (all as AllLogins) : {};
  } catch {
    return {};
  }
};

const writeAll = (all: AllLogins): Promise<void> =>
  invoke("write_plugin_logins", { logins: JSON.stringify(all) });

/**
 * The plugin sign-ins this computer keeps, in the terminal's own file
 * (`plugin-logins.json`), so a plugin signed in to with
 * `cribbit plugins sign-in` works for the desktop app's agents too.
 */
export const desktopPluginLogins: PluginLogins = {
  read: async (url) => (await readAll())[url] ?? {},
  update: async (url, change) => {
    const all = await readAll();

    await writeAll({ ...all, [url]: change(all[url] ?? {}) });
  },
  forget: async (url) => {
    const all = await readAll();

    await writeAll(Object.fromEntries(Object.entries(all).filter(([at]) => at !== url)));
  },
  forgetAll: () => writeAll({}),
};

/**
 * Hands agents the crib's plugins as this computer is signed in to them, as
 * the terminal does. The sign-ins, the MCP client and the app's own `fetch`,
 * which reaches a plugin's servers through the Rust side, since they send no
 * CORS a web view would need, load only when a checkout's agent first needs
 * them, and the plugins each is asked about once while the app runs.
 */
export const desktopSignIntoPlugins = (): ThisComputer["signIntoPlugins"] => {
  let signIns: Promise<PluginSignIns> | null = null;

  return (servers) => {
    signIns ??= Promise.all([
      import("@cribbit/crib/plugins"),
      import("@tauri-apps/plugin-http"),
    ]).then(([{ createPluginSignIns }, { fetch }]) =>
      createPluginSignIns({ logins: desktopPluginLogins, now: Date.now, fetchFn: fetch }),
    );

    return signIns.then(({ attach }) => attach(servers));
  };
};
