import { limits, type Paint, paints, type Shape, shapes, type StoredBlock } from "@punktown/models";

import { meadowGrid } from "./grid/meadowGrid";
import type { PlotId, TownGrid } from "./grid/townGrid";

/** A block's place, as it's stored: its plot and its storey, counting up from 0 at the ground. */
export type BlockId = string;

/** One storey of one plot, whether built or only pointed at. */
export type Block = { readonly plot: PlotId; readonly storey: number };

/** What a block is built as, and in what colour, and what follows from its shape. */
export type Look = {
  readonly shape: Shape;
  readonly paint: Paint;
  /** Whether it's a drum standing by itself, rather than running into the blocks beside it. */
  readonly round: boolean;
  /** Whether it's topped with battlements rather than a roof. */
  readonly battlements: boolean;
};

/**
 * What people have asked for, and nothing more: which plots of the sea are
 * land, which are paved, and what's built where. Every shore, wall, door,
 * window, roof and arch is worked out from this, the same by everyone, so
 * building is only ever saying where something should be.
 */
export type Town = {
  /** The plots that are land, by number; every other is sea. */
  readonly land: Readonly<Record<string, true>>;
  readonly blocks: Readonly<Record<BlockId, StoredBlock>>;
  /** The paved plots, by number. */
  readonly paths: Readonly<Record<string, true>>;
};

/** How a crib begins: open sea. */
export const emptyTown: Town = { land: {}, blocks: {}, paths: {} };

/** How high a house can go: tall enough for a tower, and low enough to still fit the view. */
export const mostStoreys = limits.storey + 1;

export const blockId = (plot: PlotId, storey: number): BlockId => `${plot}:${storey}`;

export const blockOf = (id: BlockId): Block => {
  const [plot, storey] = id.split(":").map(Number);

  return { plot, storey };
};

/** Every look there is, by how it's stored, so the same look is always the same object. */
const looks: ReadonlyMap<string, Look> = new Map(
  shapes.flatMap((shape) =>
    paints.map((paint): [StoredBlock, Look] => [
      `${shape} ${paint}`,
      {
        shape,
        paint,
        round: shape === "tower" || shape === "keep",
        battlements: shape === "castle" || shape === "keep",
      },
    ]),
  ),
);

/** What's built on `plot` at `storey`, or `null` for nothing. */
export const lookAt = (town: Town, plot: PlotId | null, storey: number): Look | null => {
  return plot === null ? null : (looks.get(town.blocks[blockId(plot, storey)]) ?? null);
};

/** Whether anything's built on `plot` at `storey`. */
export const isBuilt = (town: Town, plot: PlotId | null, storey: number): boolean => {
  return lookAt(town, plot, storey) !== null;
};

/**
 * Whether two plots side by side are one building at `storey`: square blocks
 * of one shape and paint run into each other, and a round one never does.
 */
export const isJoined = (
  town: Town,
  plot: PlotId | null,
  beside: PlotId | null,
  storey: number,
): boolean => {
  const look = lookAt(town, plot, storey);

  return look !== null && !look.round && look === lookAt(town, beside, storey);
};

export const isLand = (town: Town, plot: PlotId | null): boolean => {
  return plot !== null && Object.hasOwn(town.land, plot);
};

export const isPaved = (town: Town, plot: PlotId | null): boolean => {
  return plot !== null && Object.hasOwn(town.paths, plot);
};

/** Whether there's anything to stand on: land, a pier or a bridge, or the floor of a house. */
export const isDry = (town: Town, plot: PlotId | null): boolean => {
  return isLand(town, plot) || isPaved(town, plot) || isBuilt(town, plot, 0);
};

/** How many storeys up the top of whatever's on `plot` is, or 0 for bare ground. */
export const heightOf = (town: Town, plot: PlotId): number => {
  for (let storey = mostStoreys - 1; storey >= 0; storey -= 1) {
    if (isBuilt(town, plot, storey)) {
      return storey + 1;
    }
  }

  return 0;
};

/**
 * What's stored as a town, leaving out anything this app doesn't know: a plot
 * off the grid, or a paint a newer one added. The rules can't check inside a
 * map, so nothing read from one is taken on trust. A plan stored before there
 * was any sea had an island under all of it, and still does.
 */
export const townOf = (
  stored:
    | { readonly land?: unknown; readonly blocks?: unknown; readonly paths?: unknown }
    | undefined,
  grid: TownGrid = meadowGrid,
): Town => {
  const entries = (value: unknown) =>
    typeof value === "object" && value !== null ? Object.entries(value) : [];
  const isPlot = (plot: number) => Number.isInteger(plot) && plot >= 0 && plot < grid.plots.length;

  const plotsOf = (value: unknown) =>
    Object.fromEntries(
      entries(value).filter(([plot, there]) => isPlot(Number(plot)) && there === true),
    ) as Readonly<Record<string, true>>;
  const beforeSea = stored !== undefined && stored.land === undefined;

  return {
    land: beforeSea
      ? Object.fromEntries(grid.plots.map(({ id }) => [id, true as const]))
      : plotsOf(stored?.land),
    blocks: Object.fromEntries(
      entries(stored?.blocks).filter(([id, look]) => {
        const { plot, storey } = blockOf(id);

        return (
          id === blockId(plot, storey) &&
          isPlot(plot) &&
          Number.isInteger(storey) &&
          storey >= 0 &&
          storey < mostStoreys &&
          looks.has(String(look))
        );
      }),
    ) as Town["blocks"],
    paths: plotsOf(stored?.paths),
  };
};
