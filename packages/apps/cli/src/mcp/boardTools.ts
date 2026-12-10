import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

import {
  type Board,
  type BoardCard,
  boardOf,
  bottomOf,
  cardProblem,
  furnitureSpecs,
  namesProblem,
} from "@cribbit/crib";
import type { BoardStore, FurnishingsStore, StandingPiece } from "@cribbit/crib/firestore";
import { boardSettings } from "@cribbit/models";

import { said } from "./said";

/** Who the board tools act for, and where they read and write the crib's boards. */
export type BoardToolsContext = {
  readonly cribId: string;
  readonly critterId: string;
  readonly uid: string;
  readonly store: Pick<FurnishingsStore, "read">;
  readonly boards: Pick<BoardStore, "read" | "lay" | "write" | "remove">;
  readonly newId: () => string;
};

/** A board as an agent reads it: its layout, and each card with who's on it. */
const describe = (board: Board, critterId: string) => ({
  furniture_id: board.furnitureId,
  columns: board.columns,
  lanes: board.lanes,
  cards: board.cards.map((card) => ({
    id: card.id,
    title: card.title,
    note: card.note,
    column: card.column,
    lane: card.lane,
    taken_by:
      card.critterId === null ? null : card.critterId === critterId ? "you" : card.critterId,
  })),
});

/** Where a card goes on `board`, from the names an agent gave, or why it can't go there. */
const placeOn = (
  board: Board,
  column: string | undefined,
  lane: string | undefined,
): { column: string; lane: string | null } | string => {
  const into = column ?? board.columns[0];

  if (!board.columns.includes(into)) {
    return `The board has no "${into}" column. Its columns are ${board.columns.join(", ")}.`;
  }

  if (board.lanes.length === 0) {
    return lane === undefined ? { column: into, lane: null } : "The board has no swim lanes.";
  }

  const across = lane ?? board.lanes[0];

  return board.lanes.includes(across)
    ? { column: into, lane: across }
    : `The board has no "${across}" lane. Its lanes are ${board.lanes.join(", ")}.`;
};

/**
 * The tools for the crib's kanban boards: reading one whole, laying out its
 * columns and swim lanes, and adding, changing and taking away its cards.
 * Agents keep the boards; the household watches them in the meadow.
 */
export const registerBoardTools = (server: McpServer, context: BoardToolsContext): void => {
  const { cribId, critterId, uid, store, boards, newId } = context;

  /** The board on `furnitureId`, or the crib's only board when none is named, or why there's none. */
  const boardAt = async (furnitureId: string | undefined): Promise<Board | string> => {
    const { furniture } = await store.read(cribId);
    const standing = furniture.filter(({ kind }) => furnitureSpecs[kind].keeps === "board");
    const piece: StandingPiece | undefined =
      furnitureId === undefined
        ? standing.length === 1
          ? standing[0]
          : undefined
        : standing.find(({ id }) => id === furnitureId);

    if (piece === undefined) {
      return standing.length === 0
        ? "No kanban board stands in the crib: the household buys one in the meadow's shop."
        : `Name which board with furniture_id: ${standing.map(({ id }) => id).join(", ")}.`;
    }

    return boardOf(piece.id, await boards.read(cribId));
  };

  /** The card `cardId` and the board it's on, or why there's no such card. */
  const cardAt = async (cardId: string): Promise<{ board: Board; card: BoardCard } | string> => {
    const { cards } = await boards.read(cribId);
    const found = cards.find(({ id }) => id === cardId);

    if (found === undefined) {
      return `No card has the id ${cardId}: read_board lists each card's id.`;
    }

    const board = await boardAt(found.furnitureId);

    return typeof board === "string"
      ? board
      : { board, card: board.cards.find(({ id }) => id === cardId) ?? found };
  };

  server.registerTool(
    "read_board",
    {
      title: "Read a kanban board",
      description:
        "Reads one of the household's kanban boards in its Cribbit crib whole: its columns (such as " +
        "To do, Doing and Done), its swim lanes, and every card, top to bottom, with who's on it. " +
        "Leave out furniture_id when the crib has only one board.",
      inputSchema: z.object({
        furniture_id: z.string().optional().describe("The board's id, from list_furniture"),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ furniture_id }) => {
      const board = await boardAt(furniture_id);

      return typeof board === "string"
        ? said(board, true)
        : said(JSON.stringify(describe(board, critterId), null, 2));
    },
  );

  server.registerTool(
    "set_board",
    {
      title: "Lay out a kanban board",
      description:
        `Sets a kanban board's columns, left to right (1 to ${boardSettings.mostColumns}), and its ` +
        `swim lanes, top to bottom (0 to ${boardSettings.mostLanes}), each named in a word or two. ` +
        "Move cards out of a column or lane before taking it away.",
      inputSchema: z.object({
        furniture_id: z.string().describe("The board's id, from list_furniture"),
        columns: z.array(z.string()).describe("The columns, left to right"),
        lanes: z.array(z.string()).optional().describe("The swim lanes, top to bottom, if any"),
      }),
    },
    async ({ furniture_id, columns, lanes = [] }) => {
      const board = await boardAt(furniture_id);

      if (typeof board === "string") {
        return said(board, true);
      }

      const problem = namesProblem(columns, "columns") ?? namesProblem(lanes, "lanes");
      // A board that loses all its lanes, or gains its first, keeps every card
      // in view: the cards of a board with lanes and none show in its first.
      const stranded = board.cards.filter(
        (card) =>
          !columns.includes(card.column) ||
          (lanes.length > 0 && card.lane !== null && !lanes.includes(card.lane)),
      );

      if (problem !== null) {
        return said(problem, true);
      }

      if (stranded.length > 0) {
        return said(
          `Move these cards first, or they'd have nowhere to be: ${stranded.map(({ id }) => id).join(", ")}.`,
          true,
        );
      }

      await boards.lay(cribId, uid, { furnitureId: board.furnitureId, columns, lanes });

      return said(`The board's columns are now ${columns.join(", ")}.`);
    },
  );

  server.registerTool(
    "add_card",
    {
      title: "Add a card to a kanban board",
      description:
        "Adds a card to the bottom of a column of a kanban board, the first column and lane unless " +
        `you name others. A board holds at most ${boardSettings.mostCards} cards. Set take to put ` +
        "yourself on it.",
      inputSchema: z.object({
        furniture_id: z
          .string()
          .optional()
          .describe("The board's id, if the crib has more than one"),
        title: z.string().describe("The work, in a line"),
        note: z.string().optional().describe("Anything more about it"),
        column: z.string().optional().describe("Which column, by name"),
        lane: z.string().optional().describe("Which swim lane, by name"),
        take: z.boolean().optional().describe("Whether you're on it"),
      }),
    },
    async ({ furniture_id, title, note = "", column, lane, take = false }) => {
      const board = await boardAt(furniture_id);

      if (typeof board === "string") {
        return said(board, true);
      }

      const place = placeOn(board, column, lane);
      const problem =
        typeof place === "string" ? place : cardProblem({ title: title.trim(), note });

      if (problem !== null || typeof place === "string") {
        return said(problem ?? "", true);
      }

      if (board.cards.length >= boardSettings.mostCards) {
        return said(
          `The board is full at ${boardSettings.mostCards} cards: take some away first.`,
          true,
        );
      }

      const id = newId();

      await boards.write(cribId, uid, {
        id,
        furnitureId: board.furnitureId,
        title: title.trim(),
        note,
        ...place,
        critterId: take ? critterId : null,
        order: bottomOf(board, place.column, place.lane),
      });

      return said(`Added card ${id} to ${place.column}.`);
    },
  );

  server.registerTool(
    "update_card",
    {
      title: "Change or move a card on a kanban board",
      description:
        "Changes a card's title or note, moves it to another column or lane (to the bottom), or " +
        'says who\'s on it: taken_by "me" for you, or "nobody". Leave out what stays the same.',
      inputSchema: z.object({
        card_id: z.string().describe("The card's id, from read_board"),
        title: z.string().optional(),
        note: z.string().optional(),
        column: z.string().optional().describe("The column to move it to"),
        lane: z.string().optional().describe("The swim lane to move it to"),
        taken_by: z.enum(["me", "nobody"]).optional(),
      }),
    },
    async ({ card_id, title, note, column, lane, taken_by }) => {
      const found = await cardAt(card_id);

      if (typeof found === "string") {
        return said(found, true);
      }

      const { board, card } = found;
      const place = placeOn(board, column ?? card.column, lane ?? card.lane ?? undefined);
      const words = { title: title?.trim() ?? card.title, note: note ?? card.note };
      const problem = typeof place === "string" ? place : cardProblem(words);

      if (problem !== null || typeof place === "string") {
        return said(problem ?? "", true);
      }

      const moved = place.column !== card.column || place.lane !== card.lane;

      await boards.write(cribId, uid, {
        ...card,
        ...words,
        ...place,
        critterId: taken_by === undefined ? card.critterId : taken_by === "me" ? critterId : null,
        order: moved ? bottomOf(board, place.column, place.lane) : card.order,
      });

      return said(
        `Card ${card.id} is in ${place.column}${place.lane === null ? "" : `, ${place.lane}`}.`,
      );
    },
  );

  server.registerTool(
    "remove_card",
    {
      title: "Take a card off a kanban board",
      description: "Takes a card off its board for good. To mark work finished, move it instead.",
      inputSchema: z.object({ card_id: z.string().describe("The card's id, from read_board") }),
      annotations: { destructiveHint: true },
    },
    async ({ card_id }) => {
      const found = await cardAt(card_id);

      if (typeof found === "string") {
        return said(found, true);
      }

      await boards.remove(cribId, card_id);

      return said(`Took "${found.card.title}" off the board.`);
    },
  );
};
