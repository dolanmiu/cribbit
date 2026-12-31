import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

import { boardSettings } from "@punktown/models";

import { bottomOf, cardProblem, namesProblem } from "../furniture/board";
import { type BoardToolsContext, createBoardAccess, describeBoard, placeOn } from "./boardAccess";
import { said } from "./said";

/**
 * The tools for the crib's kanban boards: reading one whole, laying out its
 * columns and swim lanes, and adding, changing and taking away its cards.
 * Agents keep the boards; the household watches them in the meadow.
 */
export const registerBoardTools = (server: McpServer, context: BoardToolsContext): void => {
  const { cribId, critterId, uid, boards, newId } = context;
  const { boardAt, changeableBoard, changeableCard } = createBoardAccess(context);

  server.registerTool(
    "read_board",
    {
      title: "Read a kanban board",
      description:
        "Reads the whole of a kanban board in the household's town in PunkTown: its columns (such as " +
        "To do, Doing and Done), its swim lanes, and every card, top to bottom, with who's on it. " +
        "Leave out furniture_id when the town has only one board.",
      inputSchema: z.object({
        furniture_id: z.string().optional().describe("The board's id, from list_furniture"),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ furniture_id }) => {
      const board = await boardAt(furniture_id);

      return typeof board === "string"
        ? said(board, true)
        : said(JSON.stringify(describeBoard(board, critterId), null, 2));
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
      const board = await changeableBoard(furniture_id);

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

      await boards.lay(cribId, uid, {
        furnitureId: board.furnitureId,
        columns,
        lanes,
        keptIn: null,
      });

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
          .describe("The board's id, if the town has more than one"),
        title: z.string().describe("The work, in a line"),
        note: z.string().optional().describe("Anything more about it"),
        column: z.string().optional().describe("Which column, by name"),
        lane: z.string().optional().describe("Which swim lane, by name"),
        take: z.boolean().optional().describe("Whether you're on it"),
      }),
    },
    async ({ furniture_id, title, note = "", column, lane, take = false }) => {
      const board = await changeableBoard(furniture_id);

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
      const found = await changeableCard(card_id);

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
      const found = await changeableCard(card_id);

      if (typeof found === "string") {
        return said(found, true);
      }

      await boards.remove(cribId, card_id);

      return said(`Took "${found.card.title}" off the board.`);
    },
  );
};
