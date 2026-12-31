import { Channel, invoke } from "@tauri-apps/api/core";

import type {
  PluginLogin,
  PluginLogins,
  PluginSignIns,
  SignInReturn,
} from "@punktown/crib/plugins";

import type { PluginSignInsHere, ThisComputer } from "../checkouts/thisComputer";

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
 * `punktown plugins sign-in` works for the desktop app's agents too.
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

/** What came back from a plugin's sign-in page, as `Returned` in Rust. */
type Returned =
  | { readonly kind: "signedIn"; readonly code: string; readonly iss: string | null }
  | { readonly kind: "refused"; readonly why: string }
  | { readonly kind: "timedOut" };

/** The MCP client and the app's own `fetch`, loaded only once a plugin is first needed. */
const loadPlugins = () =>
  Promise.all([import("@punktown/crib/plugins"), import("@tauri-apps/plugin-http")]);

/** A one-off code for one sign-in: 24 random bytes, written in hex. */
const newState = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(24)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");

/**
 * Signs this computer in to the plugin at `url` from the app, as the
 * terminal's `punktown plugins sign-in` does: the Rust side listens on
 * `127.0.0.1` for the browser to come back (`listen_for_plugin_sign_in`),
 * and the plugin's sign-in page opens in the person's browser, as every
 * link that asks for a window of its own does.
 */
const signInHere = async (url: string): Promise<void> => {
  const state = newState();
  let settle: (returned: Returned) => void = () => {};
  const returned = new Promise<Returned>((resolve) => (settle = resolve));
  const port = await invoke<number>("listen_for_plugin_sign_in", {
    state,
    onBack: new Channel<Returned>((back) => settle(back)),
  });
  const back = returned.then((came): SignInReturn => {
    if (came.kind === "signedIn") {
      return { code: came.code, iss: came.iss ?? undefined };
    }

    throw new Error(
      came.kind === "refused"
        ? `The plugin turned signing in down: ${came.why}.`
        : "Signing in took too long, so it stopped. Try again.",
    );
  });
  const [{ signInThrough }, { fetch }] = await loadPlugins();

  // A sign-in that never sends the person off never waits for them back.
  back.catch(() => {});
  await signInThrough(url, {
    logins: desktopPluginLogins,
    redirectUrl: `http://127.0.0.1:${port}/callback`,
    state,
    open: (page) => window.open(page, "_blank"),
    back,
    now: Date.now,
    fetchFn: fetch,
  });
};

/**
 * The crib's plugins as this computer is signed in to them: handed to
 * agents as the terminal hands them (`signIntoPlugins`), through their
 * critters (`relayPlugins`), read for views (`readPlugins`), and signed in
 * to and out of from the Plugins page (`pluginSignIns`). The sign-ins, the MCP
 * client and the app's own `fetch`, which reaches a plugin's servers
 * through the Rust side, since they send no CORS a web view would need,
 * load only once a plugin is first needed, and whether each plugin needs
 * signing in is asked once while the app runs.
 */
export const desktopPlugins = (): Pick<
  ThisComputer,
  "signIntoPlugins" | "relayPlugins" | "readPlugins" | "pluginSignIns"
> => {
  let signIns: Promise<PluginSignIns> | null = null;
  const loaded = (): Promise<PluginSignIns> =>
    (signIns ??= loadPlugins().then(([{ createPluginSignIns }, { fetch }]) =>
      createPluginSignIns({ logins: desktopPluginLogins, now: Date.now, fetchFn: fetch }),
    ));
  const pluginSignIns: PluginSignInsHere = {
    standing: async (url) => {
      if ((await desktopPluginLogins.read(url)).tokens !== undefined) {
        return "signedIn";
      }

      return (await (await loaded()).needsSignIn(url)) ? "needsSignIn" : "needsNone";
    },
    signIn: signInHere,
    signOut: (url) => desktopPluginLogins.forget(url),
  };

  const signIntoPlugins: ThisComputer["signIntoPlugins"] = async (servers) =>
    (await loaded()).attach(servers);

  return {
    signIntoPlugins,
    readPlugins: async (plugins, spec, older) => {
      const [{ createSourceReader }, { fetch }] = await loadPlugins();

      return createSourceReader({ signIntoPlugins, fetchFn: fetch })(plugins, spec, older);
    },
    relayPlugins: async (plugins, errands) => {
      const [[{ createPluginRelay }, { fetch }], { hostTools }] = await Promise.all([
        loadPlugins(),
        import("./cribToolsHost"),
      ]);

      return createPluginRelay({ host: hostTools, fetchFn: fetch })(plugins, errands);
    },
    pluginSignIns,
  };
};
