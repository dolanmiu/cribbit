import type { Board } from "@punktown/crib";

/** A card as the board's picture shows it: its title, and whether a critter's agent is on it. */
export type PictureCard = { readonly title: string; readonly taken: boolean };

/** One column of one lane, where its cards are drawn: as many as fit, and how many more there are. */
export type BoardCell = {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  /** Which column it's in, left to right, which tints its cards. */
  readonly column: number;
  readonly cards: readonly PictureCard[];
  readonly more: number;
};

/** Where everything on a board's face goes, in pixels on a face `size` big. */
export type BoardPicture = {
  readonly columns: readonly {
    readonly name: string;
    readonly x: number;
    readonly width: number;
  }[];
  readonly lanes: readonly { readonly name: string; readonly y: number; readonly height: number }[];
  readonly cells: readonly BoardCell[];
};

/** The sizes the picture is laid out in, in pixels. */
export const boardFace = {
  width: 512,
  height: 320,
  header: 44,
  gutter: 64,
  cardHeight: 26,
  gap: 5,
  padding: 6,
} as const;

/** How many cards fit down a cell `height` tall. */
const fitting = (height: number): number => {
  const { cardHeight, gap, padding } = boardFace;

  return Math.max(0, Math.floor((height - padding * 2 + gap) / (cardHeight + gap)));
};

/**
 * Where `board`'s columns, swim lanes and cards go on its face. The meadow
 * shows a board small, so a cell shows as many cards as fit, and says how
 * many more it holds; its card in the HUD lists them all.
 */
export const boardPicture = (board: Board): BoardPicture => {
  const { width, height, header, gutter } = boardFace;
  const left = board.lanes.length === 0 ? 0 : gutter;
  const columnWidth = (width - left) / board.columns.length;
  const laneNames: readonly (string | null)[] = board.lanes.length === 0 ? [null] : board.lanes;
  const laneHeight = (height - header) / laneNames.length;
  const columns = board.columns.map((name, index) => ({
    name,
    x: left + index * columnWidth,
    width: columnWidth,
  }));
  const cells = laneNames.flatMap((lane, row) =>
    columns.map((column, index) => {
      const held = board.cards.filter((card) => card.column === column.name && card.lane === lane);
      const room = fitting(laneHeight);
      const shown = held.length > room ? Math.max(0, room - 1) : held.length;

      return {
        x: column.x,
        y: header + row * laneHeight,
        width: columnWidth,
        height: laneHeight,
        column: index,
        cards: held
          .slice(0, shown)
          .map(({ title, critterId }) => ({ title, taken: critterId !== null })),
        more: held.length - shown,
      };
    }),
  );

  return {
    columns,
    lanes: board.lanes.map((name, row) => ({
      name,
      y: header + row * laneHeight,
      height: laneHeight,
    })),
    cells,
  };
};
