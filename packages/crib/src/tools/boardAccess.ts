import type { BoardStore, FurnishingsStore, StandingPiece } from "../firestore";
import { type Board, type BoardCard, boardOf } from "../furniture/board";
import { furnitureSpecs } from "../furniture/catalogue";
import type { CritterGoes } from "./pieceKeeping";

/** Who the board tools act for, and where they read and write the crib's boards. */
export type BoardToolsContext = CritterGoes & {
  readonly cribId: string;
  readonly critterId: string;
  readonly uid: string;
  readonly store: Pick<FurnishingsStore, "read">;
  readonly boards: Pick<BoardStore, "read" | "lay" | "write" | "remove" | "copy">;
  readonly newId: () => string;
};

/** A board as an agent reads it: its layout, and each card with who's on it. */
export const describeBoard = (board: Board, critterId: string) => ({
  furniture_id: board.furnitureId,
  columns: board.columns,
  lanes: board.lanes,
  kept_in:
    board.keptIn === null
      ? null
      : {
          where: board.keptIn.where,
          wiring: board.keptIn.wiring,
          every_minutes: board.keptIn.everyMinutes,
          copied_by: board.keptIn.critterId === critterId ? "you" : board.keptIn.critterId,
          note: "This board is a copy: change it where it's kept with your other tools, then copy it here with copy_board.",
        },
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
export const placeOn = (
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
 * Finding the board or card an agent names, with a reason it can act on when
 * there's none. A board copied from elsewhere is changed where it's kept, so
 * the ways to change one here turn it back, saying so.
 */
export const createBoardAccess = ({ cribId, store, boards, goTo }: BoardToolsContext) => {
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
        ? "No kanban board stands in the crib: the household buys one in the meadow, in Buy mode."
        : `Name which board with furniture_id: ${standing.map(({ id }) => id).join(", ")}.`;
    }

    await goTo?.({ furnitureId: piece.id });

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

  /** Why `board` can't be changed here, or `null` when it can. */
  const keptElsewhere = (board: Board): string | null =>
    board.keptIn === null
      ? null
      : `This board is kept in ${board.keptIn.where}: change it there, then copy it here with copy_board.`;

  return {
    boardAt,
    cardAt,
    /** The board on `furnitureId`, if it's kept here, or why it can't be changed. */
    changeableBoard: async (furnitureId: string | undefined): Promise<Board | string> => {
      const board = await boardAt(furnitureId);

      return typeof board === "string" ? board : (keptElsewhere(board) ?? board);
    },
    /** The card `cardId` and its board, if it's kept here, or why it can't be changed. */
    changeableCard: async (cardId: string): Promise<{ board: Board; card: BoardCard } | string> => {
      const found = await cardAt(cardId);

      return typeof found === "string" ? found : (keptElsewhere(found.board) ?? found);
    },
  };
};
