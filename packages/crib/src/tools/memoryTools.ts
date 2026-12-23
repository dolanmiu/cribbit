import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

import { limits, sheetSettings } from "@cribbit/models";

import type { HouseholdStore } from "../firestore/householdStore";
import { type Sheet, sheetProblem, sheetsIn } from "../furniture/sheets";
import type { NoteToolsContext } from "./noteTools";
import { piecesKeeping } from "./pieceKeeping";
import { said } from "./said";

/** Who the memory tools act for, and where its memory is kept. */
export type MemoryToolsContext = NoteToolsContext & {
  readonly household: Pick<HouseholdStore, "read">;
};

/**
 * The note a critter keeps its memory in. Its id is the critter's own, so
 * the memory is found again wherever it was filed, and no critter keeps two.
 */
export const memoryNoteId = (critterId: string): string =>
  `memory-${critterId}`.slice(0, limits.id);

const nowhere =
  "No filing cabinet stands in the crib, so there's nowhere to keep a memory: the household " +
  "buys one in the meadow, in Buy mode.";

/**
 * The tools for a critter's memory. Each task starts a new agent, which
 * knows nothing the earlier ones learned, such as how the checkout builds
 * and tests or what they ruled out. So each agent reads what the critter
 * remembers as it starts, and keeps what a later task would want to know
 * as it ends. The memory is a note in one of the crib's filing cabinets,
 * so the household can read what its critters have learned too.
 */
export const registerMemoryTools = (server: McpServer, context: MemoryToolsContext): void => {
  const { cribId, critterId, uid, store, sheets, household, goTo } = context;
  const id = memoryNoteId(critterId);

  /** The cabinets standing, every note, and the memory if a cabinet standing keeps it. */
  const look = async () => {
    const [standing, all] = await Promise.all([
      piecesKeeping(store, cribId, "notes"),
      sheets.read(cribId),
    ]);
    const memory = all.find((sheet) => sheet.id === id && standing.includes(sheet.furnitureId));

    return { standing, all, memory };
  };

  /** What a new memory is called, so the household can tell whose it is. */
  const titleOf = async (): Promise<string> => {
    const { critters } = await household.read(cribId);
    const name = critters.find((critter) => critter.id === critterId)?.name;

    return name === undefined ? "A critter's memory" : `${name}'s memory`.slice(0, limits.title);
  };

  server.registerTool(
    "read_memory",
    {
      title: "Read what you remember",
      description:
        "Reads what you kept from your earlier tasks with write_memory, such as how this " +
        "checkout builds and tests, or what you tried and ruled out. Read it as a task starts.",
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true },
    },
    async () => {
      const kept = await look();

      if (kept.memory !== undefined) {
        await goTo?.({ furnitureId: kept.memory.furnitureId });
      }

      const { memory } = kept.memory === undefined || goTo === undefined ? kept : await look();

      if (memory === undefined) {
        return said(
          "You don't remember anything yet: keep what a later task would want to know with " +
            "write_memory.",
        );
      }

      return said(memory.text);
    },
  );

  server.registerTool(
    "write_memory",
    {
      title: "Keep something in mind for later tasks",
      description:
        "Keeps what a later task of yours would want to know, such as how this checkout builds " +
        "and tests, or what you tried and ruled out, in a note the household can read too. It " +
        "replaces all you remembered, so keep what still holds from read_memory and drop what " +
        "doesn't. Write it as a task ends, if you learned something worth keeping.",
      inputSchema: z.object({
        text: z
          .string()
          .describe(`All you remember, in up to ${sheetSettings.textLength} characters`),
      }),
    },
    async ({ text }) => {
      const { standing, all, memory } = await look();
      const hasRoom = (cabinet: string) =>
        sheetsIn(cabinet, all).length < sheetSettings.mostPerPiece;
      const cabinet = memory?.furnitureId ?? standing.find(hasRoom);

      if (cabinet === undefined) {
        return said(
          standing.length === 0
            ? nowhere
            : `Every filing cabinet is full at ${sheetSettings.mostPerPiece} notes: take one away first.`,
          true,
        );
      }

      const words = { title: memory?.title ?? (await titleOf()), text };
      const problem = sheetProblem(words);

      if (problem !== null) {
        return said(problem, true);
      }

      await goTo?.({ furnitureId: cabinet });

      // A memory left behind in a cabinet that's gone can't move, so it goes first.
      if (memory === undefined && all.some((sheet: Sheet) => sheet.id === id)) {
        await sheets.remove(cribId, id);
      }

      await sheets.write(cribId, uid, {
        id,
        furnitureId: cabinet,
        ...words,
        keptIn: null,
        critterId,
      });

      return said("Kept it in mind.");
    },
  );
};
