import type { McpServer } from "@modelcontextprotocol/server";
import type { Firestore } from "firebase/firestore";

import {
  createBoardStore,
  createFurnishingsStore,
  createHouseholdStore,
  createKeepsakeStore,
  createSheetStore,
  createTaskWrites,
} from "../firestore";
import { createCribTools } from "./cribTools";
import type { VisitPiece } from "./pieceKeeping";
import type { HostedTools } from "./toolsBridge";

/** Who the crib's tools act for: the crib, the critter whose agent uses them, and who runs it. */
export type CribToolsFor = {
  readonly cribId: string;
  readonly critterId: string;
  /** Whoever runs the critter, who every write is made as. */
  readonly uid: string;
};

/**
 * Hosts the crib's tools on this computer for the agent working for
 * `who.critterId`, and says how the agent reaches them. The terminal and the
 * desktop app each host them their own way, and hear through `visit` which
 * piece each tool works at, to send the critter there.
 */
export type HostCribTools = (who: CribToolsFor, visit: VisitPiece) => Promise<HostedTools>;

/**
 * Makes the crib's tools afresh for each agent that connects, reading and
 * writing the crib in `db` as `who.uid`. The terminal and the desktop app
 * both host them this way, over the connection to the crib they already
 * have, and hear through `visit` which piece each tool works at.
 */
export const cribToolsOn = (
  db: Firestore,
  who: CribToolsFor,
  visit?: VisitPiece,
): (() => McpServer) => {
  const store = createFurnishingsStore(db);
  const keepsakes = createKeepsakeStore(db);
  const boards = createBoardStore(db);
  const sheets = createSheetStore(db);
  const household = createHouseholdStore(db);
  const tasks = createTaskWrites(db);

  return () =>
    createCribTools({
      ...who,
      store,
      keepsakes,
      boards,
      sheets,
      household,
      tasks,
      newId: () => crypto.randomUUID(),
      visit,
    });
};
