import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import { randomUUID } from "node:crypto";

import {
  createBoardStore,
  createFurnishingsStore,
  createKeepsakeStore,
  createSheetStore,
} from "@cribbit/crib/firestore";

import { createTerminalAccounts } from "../account/terminalAccounts";
import type { FirebaseServices } from "../services/firebase";
import { createCribTools } from "./cribTools";

/**
 * Serves the crib's tools over this process's stdio, as `cribbit mcp`, until
 * the agent that started it lets go. It acts as whoever the terminal is
 * signed in as, from the session the terminal keeps, so an agent needs no
 * credentials of its own to show things in the meadow. Its stdout belongs to
 * the protocol, so anything it says to a person goes to stderr.
 */
export const serveCribTools = async (
  firebase: FirebaseServices,
  { cribId, critterId }: { readonly cribId: string; readonly critterId: string },
): Promise<number> => {
  const account = await createTerminalAccounts(firebase.auth).restore();

  if (account === null) {
    console.error("The terminal isn't signed in: run cribbit in a checkout to sign in first.");
    return 1;
  }

  const server = createCribTools({
    cribId,
    critterId,
    uid: account.uid,
    store: createFurnishingsStore(firebase.db),
    keepsakes: createKeepsakeStore(firebase.db),
    boards: createBoardStore(firebase.db),
    sheets: createSheetStore(firebase.db),
    newId: randomUUID,
  });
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
