import { randomUUID } from "node:crypto";

import type { RunnerIdentity } from "@punktown/crib";
import { runnerSettings } from "@punktown/models";

/**
 * PunkTown's own account, which the server signs in as. Its uid is what a
 * hosted crib's runners and leases name, and its name is what the crib shows
 * as running the critters, as it shows a person's for their computer.
 */
export const serverAccount = { uid: "punktown-server", displayName: "PunkTown" } as const;

/**
 * A runner for one hosted crib. It offers the critters with no home, since
 * those are the ones that need no particular computer, and as many of them as
 * a crib can hold, since no browser runs a hosted crib's critters. Each crib
 * gets a runner of its own, so leaving one crib frees only that crib's
 * critters.
 */
export const serverRunner = (): RunnerIdentity => {
  return {
    id: randomUUID(),
    uid: serverAccount.uid,
    displayName: serverAccount.displayName,
    kind: "server",
    home: null,
    capacity: runnerSettings.serverCapacity,
  };
};
