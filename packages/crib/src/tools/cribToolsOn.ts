import type { McpServer } from "@modelcontextprotocol/server";
import type { Firestore } from "firebase/firestore";

import type { ToolErrands } from "../agents/errands";
import {
  createBoardStore,
  createConsultStore,
  createFurnishingsStore,
  createHireStore,
  createHouseholdStore,
  createKeepsakeStore,
  createMemoryStore,
  createSheetStore,
  createTaskWrites,
  createViewStore,
} from "../firestore";
import type { ReadSources } from "../views/sourceTrouble";
import { createCribTools } from "./cribTools";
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
 * desktop app each host them their own way, and each tool waits on the
 * critter's `errands` to be used. `readSources` reads the crib's plugins as
 * this computer is signed in to them, for the agent to build views with.
 */
export type HostCribTools = (
  who: CribToolsFor,
  errands: ToolErrands,
  readSources?: ReadSources,
) => Promise<HostedTools>;

/**
 * Makes the crib's tools afresh for each agent that connects, reading and
 * writing the crib in `db` as `who.uid`. The terminal and the desktop app
 * both host them this way, over the connection to the crib they already
 * have, with the critter's `errands` to walk it to where each tool is used.
 */
export const cribToolsOn = (
  db: Firestore,
  who: CribToolsFor,
  errands?: ToolErrands,
  readSources?: ReadSources,
): (() => McpServer) => {
  const store = createFurnishingsStore(db);
  const keepsakes = createKeepsakeStore(db);
  const boards = createBoardStore(db);
  const sheets = createSheetStore(db);
  const memories = createMemoryStore(db);
  const household = createHouseholdStore(db);
  const tasks = createTaskWrites(db);
  const consults = createConsultStore(db);
  const views = createViewStore(db);
  const hires = createHireStore(db);

  return () =>
    createCribTools({
      ...who,
      store,
      keepsakes,
      boards,
      sheets,
      memories,
      household,
      tasks,
      consults,
      hires,
      views,
      readSources,
      newId: () => crypto.randomUUID(),
      errands,
    });
};
