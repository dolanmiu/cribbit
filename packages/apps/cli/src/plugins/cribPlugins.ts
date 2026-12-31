import type { Firestore } from "firebase/firestore";

import { createPluginStore, listMemberships, type StoredPlugin } from "@punktown/crib/firestore";

import type { TerminalAccounts } from "../account/terminalAccounts";

/** One crib's plugins, read once: the first report is all it needs. */
const readPlugins = (db: Firestore, cribId: string): Promise<readonly StoredPlugin[]> => {
  return new Promise((resolve, reject) => {
    // Firestore reports after `watch` returns, so `stop` is there to call.
    const stop = createPluginStore(db).watch(
      cribId,
      (plugins) => {
        resolve(plugins);
        setTimeout(() => stop());
      },
      reject,
    );
  });
};

/**
 * The plugins of every crib this computer's terminal is signed in to, each
 * address once, or why they can't be read: `punktown plugins` runs apart from
 * the terminal, so it needs the terminal to have signed in first. A sign-in
 * belongs to a plugin's address rather than to a crib, so one covers every
 * crib that adds the plugin, and nobody has to say which crib they mean.
 */
export const cribPlugins = async (
  accounts: Pick<TerminalAccounts, "restore">,
  db: Firestore,
  webUrl: string,
): Promise<readonly StoredPlugin[] | string> => {
  const account = await accounts.restore();

  if (account === null) {
    return "Run punktown in a checkout first, to sign this computer in to PunkTown.";
  }

  const memberships = await listMemberships(db, account.uid);

  if (memberships.length === 0) {
    return `You're not in a town yet: make one at ${webUrl}.`;
  }

  const plugins = (
    await Promise.all(memberships.map(({ cribId }) => readPlugins(db, cribId)))
  ).flat();

  return plugins.filter((plugin, at) => plugins.findIndex(({ url }) => url === plugin.url) === at);
};
