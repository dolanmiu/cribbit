import { randomUUID } from "node:crypto";

import type { RunnerIdentity } from "@punktown/crib";
import { runnerSettings } from "@punktown/models";

import type { TerminalAccount } from "../account/terminalAccounts";

/**
 * Who this terminal runs as: a runner offering only the checkout's home, with
 * room for its crew, so it takes on the checkout's critters and nothing else.
 */
export const terminalRunner = (
  account: TerminalAccount,
  home: string,
  crew: number = runnerSettings.terminalCapacity,
): RunnerIdentity => {
  return {
    id: randomUUID(),
    uid: account.uid,
    displayName: account.displayName,
    kind: "cli",
    home,
    capacity: crew,
  };
};
