import type { Firestore } from "firebase/firestore";

import { createPluginStore, findCrib, type StoredPlugin } from "@cribbit/crib/firestore";

import type { TerminalAccounts } from "../account/terminalAccounts";

/**
 * The plugins of the crib this computer's terminal is signed in to, read
 * once, or why they can't be: `cribbit plugins` runs apart from the
 * terminal, so it needs the terminal to have signed in first.
 */
export const cribPlugins = async (
  accounts: Pick<TerminalAccounts, "restore">,
  db: Firestore,
  webUrl: string,
): Promise<readonly StoredPlugin[] | string> => {
  const account = await accounts.restore();

  if (account === null) {
    return "Run cribbit in a checkout first, to sign this computer in to Cribbit.";
  }

  const cribId = await findCrib(db, account.uid);

  if (cribId === null) {
    return `You're not in a crib yet: make one at ${webUrl}.`;
  }

  return new Promise((resolve, reject) => {
    // The first report is all it needs; Firestore reports after `watch` returns.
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
