import type { McpServer } from "@modelcontextprotocol/server";
import type { Firestore } from "firebase/firestore";

import {
  createBoardStore,
  createFurnishingsStore,
  createKeepsakeStore,
  createSheetStore,
} from "../firestore";
import { createCribTools } from "./cribTools";

/** Who the crib's tools act for: the crib, the critter whose agent uses them, and who runs it. */
export type CribToolsFor = {
  readonly cribId: string;
  readonly critterId: string;
  /** Whoever runs the critter, who every write is made as. */
  readonly uid: string;
};

/**
 * Makes the crib's tools afresh for each agent that connects, reading and
 * writing the crib in `db` as `who.uid`. The terminal and the desktop app
 * both host them this way, over the connection to the crib they already
 * have.
 */
export const cribToolsOn = (db: Firestore, who: CribToolsFor): (() => McpServer) => {
  const store = createFurnishingsStore(db);
  const keepsakes = createKeepsakeStore(db);
  const boards = createBoardStore(db);
  const sheets = createSheetStore(db);

  return () =>
    createCribTools({
      ...who,
      store,
      keepsakes,
      boards,
      sheets,
      newId: () => crypto.randomUUID(),
    });
};
