import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

import { type BoardCard, cardProblem, namesProblem } from "@cribbit/crib";
import { boardSettings, hookMinutes, type KeptElsewhere, limits } from "@cribbit/models";

import { type BoardToolsContext, createBoardAccess, placeOn } from "./boardAccess";
import { said } from "./said";

/** A card as an agent copies it from where the board is kept. */
type CopiedCard = {
  readonly title: string;
  readonly note?: string;
  readonly column: string;
  readonly lane?: string;
  readonly yours?: boolean;
};

/** What's wrong with where a board is kept and how it's copied, or `null` if nothing is. */
const keptProblem = ({ where, wiring, everyMinutes }: Omit<KeptElsewhere, "critterId">) => {
  if (!/^https?:\/\/\S+$/.test(where) || where.length > limits.url) {
    return "Say where the board is kept as its web address, starting http:// or https://.";
  }

  if (wiring.length === 0 || wiring.length > limits.wiring) {
    return `Say how you copy it, in up to ${limits.wiring} characters.`;
  }

  return everyMinutes !== 0 && (everyMinutes < hookMinutes.least || everyMinutes > hookMinutes.most)
    ? `every_minutes is 0, or from ${hookMinutes.least} to ${hookMinutes.most}.`
    : null;
};

/**
 * The cards `copied` as they'll be stored on a board laid out in `columns`
 * and `lanes`, in the order given within each column and lane, or why one
 * can't be.
 */
const cardsFrom = (
  copied: readonly CopiedCard[],
  layout: {
    readonly furnitureId: string;
    readonly columns: readonly string[];
    readonly lanes: readonly string[];
  },
  { critterId, newId }: Pick<BoardToolsContext, "critterId" | "newId">,
): BoardCard[] | string => {
  const board = { ...layout, keptIn: null, setAtMs: null, cards: [] };
  const placed: BoardCard[] = [];

  for (const [index, card] of copied.entries()) {
    const place = placeOn(board, card.column, card.lane);
    const words = { title: card.title.trim(), note: card.note ?? "" };
    const problem = typeof place === "string" ? place : cardProblem(words);

    if (problem !== null || typeof place === "string") {
      return `Card ${index + 1}: ${problem ?? ""}`;
    }

    placed.push({
      id: newId(),
      furnitureId: layout.furnitureId,
      ...words,
      ...place,
      critterId: card.yours === true ? critterId : null,
      order: placed.filter(({ column, lane }) => column === place.column && lane === place.lane)
        .length,
    });
  }

  return placed;
};

/**
 * The tools for a board kept outside the crib, such as in Notion: Cribbit
 * never reaches it there, so an agent reads it with its own tools and copies
 * it here whole, and changes it there rather than here. `copy_board` is also
 * how a board kept here starts being kept elsewhere, and `keep_board_here`
 * how it stops.
 */
export const registerBoardCopyTools = (server: McpServer, context: BoardToolsContext): void => {
  const { cribId, critterId, uid, boards } = context;
  const { boardAt } = createBoardAccess(context);

  server.registerTool(
    "copy_board",
    {
      title: "Copy a kanban board from where it's kept",
      description:
        "Copies a kanban board kept outside the crib, such as a Notion database, onto one of the " +
        "household's boards, replacing what it held. Read it where it's kept with your other " +
        "tools first, then send its columns, swim lanes and every card. Say where it's kept as a " +
        "link and how you copied it, so it can be copied again the same way: every_minutes is " +
        `how often (0 for only when asked, or ${hookMinutes.least} to ${hookMinutes.most}). Once ` +
        "copied, the board is changed where it's kept, then copied again.",
      inputSchema: z.object({
        furniture_id: z
          .string()
          .optional()
          .describe("The board's id, if the crib has more than one"),
        where: z
          .string()
          .describe("Its web address where it's kept, such as a Notion database's link"),
        wiring: z.string().describe("How you copied it, so it can be copied again the same way"),
        every_minutes: z.number().int().optional().describe("How often to copy it again"),
        columns: z.array(z.string()).describe("Its columns, left to right"),
        lanes: z.array(z.string()).optional().describe("Its swim lanes, top to bottom, if any"),
        cards: z
          .array(
            z.object({
              title: z.string(),
              note: z.string().optional(),
              column: z.string(),
              lane: z.string().optional(),
              yours: z.boolean().optional().describe("Whether you're the one on it"),
            }),
          )
          .describe("Every card, top to bottom within its column"),
      }),
    },
    async ({ furniture_id, where, wiring, every_minutes = 0, columns, lanes = [], cards }) => {
      const board = await boardAt(furniture_id);

      if (typeof board === "string") {
        return said(board, true);
      }

      const keptIn = {
        where: where.trim(),
        wiring: wiring.trim(),
        everyMinutes: every_minutes,
        critterId,
      };
      const layout = { furnitureId: board.furnitureId, columns, lanes };
      const problem =
        keptProblem(keptIn) ??
        namesProblem(columns, "columns") ??
        namesProblem(lanes, "lanes") ??
        (cards.length > boardSettings.mostCards
          ? `A board holds at most ${boardSettings.mostCards} cards.`
          : null);
      const copied = problem === null ? cardsFrom(cards, layout, context) : problem;

      if (typeof copied === "string") {
        return said(copied, true);
      }

      await boards.copy(cribId, uid, { ...layout, keptIn }, copied);

      return said(`Copied ${copied.length} cards from ${keptIn.where}.`);
    },
  );

  server.registerTool(
    "keep_board_here",
    {
      title: "Keep a kanban board in the crib",
      description:
        "Stops copying a kanban board from where it was kept: it keeps its cards, and from now on " +
        "is changed here with the other board tools.",
      inputSchema: z.object({
        furniture_id: z
          .string()
          .optional()
          .describe("The board's id, if the crib has more than one"),
      }),
    },
    async ({ furniture_id }) => {
      const board = await boardAt(furniture_id);

      if (typeof board === "string" || board.keptIn === null) {
        return said(typeof board === "string" ? board : "The board is kept here already.", true);
      }

      const { furnitureId, columns, lanes } = board;

      await boards.lay(cribId, uid, { furnitureId, columns, lanes, keptIn: null });

      return said("The board is kept here now, no longer copied.");
    },
  );
};
