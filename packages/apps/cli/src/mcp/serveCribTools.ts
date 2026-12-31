import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";

import { cribToolsOn } from "@punktown/crib/tools";

import { createTerminalAccounts } from "../account/terminalAccounts";
import type { FirebaseServices } from "../services/firebase";

/**
 * Serves the crib's tools over this process's stdio, as `punktown mcp`, until
 * the agent that started it lets go, for someone wiring PunkTown into an agent
 * by hand. (The terminal hosts the tools itself for its own agents.) It acts
 * as whoever the terminal is signed in as, from the session the terminal
 * keeps, so an agent needs no credentials of its own to show things in the
 * meadow. Its stdout belongs to the protocol, so anything it says to a person
 * goes to stderr.
 */
export const serveCribTools = async (
  firebase: FirebaseServices,
  { cribId, critterId }: { readonly cribId: string; readonly critterId: string },
): Promise<number> => {
  const account = await createTerminalAccounts(firebase.auth).restore();

  if (account === null) {
    console.error("The terminal isn't signed in: run punktown in a checkout to sign in first.");
    return 1;
  }

  const server = cribToolsOn(firebase.db, { cribId, critterId, uid: account.uid })();
  const transport = new StdioServerTransport();
  const closed = new Promise<void>((resolve) => {
    process.stdin.once("end", resolve);
    process.stdin.once("close", resolve);
  });

  await server.connect(transport);
  await closed;
  await server.close();

  return 0;
};
