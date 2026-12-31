import {
  boardSettings,
  type CardDocument,
  defaultColumns,
  type KeptElsewhere,
  limits,
} from "@punktown/models";

/** A card on a kanban board, as every reader sees it. */
export type BoardCard = Omit<CardDocument, "writtenBy" | "writtenAt"> & {
  readonly id: string;
};

/** How a board is laid out, and where it's really kept, as its stored document says. */
export type BoardLayout = {
  readonly furnitureId: string;
  readonly columns: readonly string[];
  readonly lanes: readonly string[];
  readonly keptIn: KeptElsewhere | null;
  /** When it was last laid out or copied, or `null` while the server has yet to stamp it. */
  readonly setAtMs: number | null;
};

/** A board's layout as an agent writes it, which the server stamps. */
export type NewLayout = Omit<BoardLayout, "setAtMs">;

/** Every board's layout in a crib, and every card on them. */
export type Boards = {
  readonly layouts: readonly BoardLayout[];
  readonly cards: readonly BoardCard[];
};

/** One kanban board, whole: its columns and lanes, and its cards in the order they're shown. */
export type Board = BoardLayout & { readonly cards: readonly BoardCard[] };

/**
 * The board on piece `furnitureId`, as it's drawn and as agents read it. A
 * board nobody has laid out has the default columns and no lanes. A card in
 * a column or lane the board no longer has, such as one copied in from
 * elsewhere, shows in its first, so no card is ever lost from view.
 */
export const boardOf = (furnitureId: string, { layouts, cards }: Boards): Board => {
  const layout = layouts.find((each) => each.furnitureId === furnitureId);
  const columns = layout?.columns.length ? layout.columns : defaultColumns;
  const lanes = layout?.lanes ?? [];
  const keptIn = layout?.keptIn ?? null;
  const setAtMs = layout?.setAtMs ?? null;
  const placed = cards
    .filter((card) => card.furnitureId === furnitureId)
    .map((card) => ({
      ...card,
      column: columns.includes(card.column) ? card.column : columns[0],
      lane:
        lanes.length === 0
          ? null
          : card.lane !== null && lanes.includes(card.lane)
            ? card.lane
            : lanes[0],
    }));
  const rank = (card: BoardCard): number[] => [
    card.lane === null ? 0 : lanes.indexOf(card.lane),
    columns.indexOf(card.column),
    card.order,
  ];

  return {
    furnitureId,
    columns,
    lanes,
    keptIn,
    setAtMs,
    cards: placed.sort((a, b) => {
      const [x, y] = [rank(a), rank(b)];
      const differs = x.findIndex((value, index) => value !== y[index]);

      return differs === -1 ? (a.id < b.id ? -1 : 1) : x[differs] - y[differs];
    }),
  };
};

/** The cards in one column and lane of `board`, top to bottom. */
export const cardsIn = (board: Board, column: string, lane: string | null): BoardCard[] => {
  return board.cards.filter((card) => card.column === column && card.lane === lane);
};

/** Where a card goes to sit at the bottom of a column and lane. */
export const bottomOf = (board: Board, column: string, lane: string | null): number => {
  return Math.max(0, ...cardsIn(board, column, lane).map(({ order }) => order + 1));
};

/**
 * What's wrong with a board's column or lane names, or `null` if nothing is.
 * Each is a word or two, said once, so a card's column or lane names one.
 */
export const namesProblem = (
  names: readonly string[],
  what: "columns" | "lanes",
): string | null => {
  const most = what === "columns" ? boardSettings.mostColumns : boardSettings.mostLanes;

  if (what === "columns" && names.length === 0) {
    return "A board needs at least one column.";
  }

  if (names.length > most) {
    return `A board has at most ${most} ${what}.`;
  }

  if (names.some((name) => name.trim() === "" || name.length > limits.name)) {
    return `Name each of the ${what} in 1 to ${limits.name} characters.`;
  }

  return new Set(names).size === names.length ? null : `Name each of the ${what} differently.`;
};

/** What's wrong with a card's words, or `null` if nothing is. */
export const cardProblem = ({ title, note }: Pick<BoardCard, "title" | "note">): string | null => {
  if (title.trim() === "" || title.length > limits.title) {
    return `Give the card a title of 1 to ${limits.title} characters.`;
  }

  return note.length > boardSettings.noteLength
    ? `Keep the card's note to ${boardSettings.noteLength} characters.`
    : null;
};
