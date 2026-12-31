import {
  chanceOf,
  type Doorway,
  isBuilt,
  isDry,
  isPaved,
  lookAt,
  openingSpecs,
  type Town,
  type TownGrid,
} from "@punktown/crib/ground";

import type { PlotSide } from "../outline";
import type { Span } from "../sheet/shapes";
import { sideLength, wallOver } from "./wallLines";

/**
 * What's in a wall: a door, or a castle's gate; a window, the wide window of a
 * shop, a tall pointed one, or a slit to look out of; or a banner hung on it.
 */
export type FittingKind = "door" | "gate" | "window" | "shop" | "lancet" | "slit" | "banner";

/** A fitting in a wall: how far along the wall it goes, and how high up from its storey's floor. */
export type Fitting = {
  readonly kind: FittingKind;
  readonly along: Span;
  readonly up: Span;
  /** Dressed up: a window with a box of flowers, or a door with a lamp by it. */
  readonly dressed: boolean;
  /** A window with shutters either side. */
  readonly shuttered: boolean;
  /** A door with nothing outside it but the sea, which has a ladder down. */
  readonly overSea: boolean;
};

/** A wall this long has room for two windows. */
const longEnoughForTwo = 1.72;

/** How wide each fitting is, and where its foot and head come. */
export const fittingSizes: Readonly<
  Record<FittingKind, { readonly width: number; readonly up: Span }>
> = {
  door: { width: openingSpecs.door.width, up: [0, openingSpecs.door.head] },
  gate: { width: openingSpecs.door.width, up: [0, 1.02] },
  window: {
    width: openingSpecs.window.width,
    up: [openingSpecs.window.sill, openingSpecs.window.head],
  },
  shop: { width: 0.94, up: [0.24, 0.9] },
  lancet: { width: 0.3, up: [0.3, 0.98] },
  slit: { width: 0.09, up: [0.4, 0.92] },
  banner: { width: 0.34, up: [0.22, 1.08] },
};

const centred = (middle: number, width: number): Span => [middle - width / 2, middle + width / 2];

const fitted = (kind: FittingKind, middle: number, more: Partial<Fitting> = {}): Fitting => ({
  kind,
  along: centred(middle, fittingSizes[kind].width),
  up: fittingSizes[kind].up,
  dressed: false,
  shuttered: false,
  overSea: false,
  ...more,
});

/** Every doorway by the sides of the plots on both sides of it, since each draws its own face of the wall. */
export const doorSides = (grid: TownGrid, doorways: readonly Doorway[]): ReadonlySet<string> => {
  return new Set(
    doorways.flatMap(({ plot, side }) => {
      const onto = grid.plots[plot].beside[side];

      return [
        `${plot}/${side}`,
        ...(onto === null ? [] : [`${onto}/${grid.plots[onto].beside.indexOf(plot)}`]),
      ];
    }),
  );
};

/** What a castle has in a wall with no gate: slits low down, and pointed windows or a banner above. */
const castleFittings = (storey: number, length: number, chance: (what: string) => number) => {
  if (storey === 0) {
    return chance("slit") < 0.7 ? [0.3, 0.7].map((along) => fitted("slit", length * along)) : [];
  }

  if (chance("banner") < 0.24) {
    return [fitted("banner", length / 2)];
  }

  return chance("window") < 0.8 ? [fitted("lancet", length / 2)] : [];
};

/** What a house has in a wall with no door: mostly a window, long walls two, and a shop front on to a path. */
const houseFittings = (
  storey: number,
  length: number,
  onPath: boolean,
  chance: (what: string) => number,
): Fitting[] => {
  if (storey === 0 && onPath && length > 1.2) {
    return [fitted("shop", length / 2)];
  }

  if (chance("window") > (storey === 0 ? 0.8 : 0.92)) {
    return [];
  }

  if (length > longEnoughForTwo) {
    return [0.29, 0.71].map((along, index) =>
      fitted("window", length * along, {
        along: centred(length * along, openingSpecs.window.width * 0.86),
        dressed: chance(`flowers ${index}`) < 0.34,
      }),
    );
  }

  return [
    fitted("window", length / 2, {
      dressed: chance("flowers 0") < 0.34,
      shuttered: length > 1.15 && chance("shutters") < 0.45,
    }),
  ];
};

/**
 * What goes in the wall over a plot's side, which nobody is ever asked. The
 * door is where critters need it; a wall with a neighbour's roof against it is
 * left blank; and the rest is by what kind of building it is.
 */
export const fittingsIn = (
  grid: TownGrid,
  town: Town,
  doors: ReadonlySet<string>,
  storey: number,
  { plot, side }: PlotSide,
): Fitting[] => {
  const look = lookAt(town, plot, storey);
  const length = sideLength(grid, plot, side);
  const beside = grid.plots[plot].beside[side];
  const name = `${plot}/${side}`;
  const chance = (what: string) => chanceOf(`${what} ${storey} ${name}`);

  if (storey === 0 && doors.has(name)) {
    return [
      fitted(look?.battlements === true ? "gate" : "door", length / 2, {
        dressed: chance("lamp") < 0.6,
        overSea: !isDry(town, beside),
      }),
    ];
  }

  const isBare =
    look === null ||
    (!look.round && wallOver(grid, town, storey, plot, side) !== "outer") ||
    isBuilt(town, beside, storey) ||
    isBuilt(town, beside, storey - 1);

  if (isBare) {
    return [];
  }

  if (look.round) {
    return chance("window") < 0.75
      ? [fitted(storey === 0 && look.battlements ? "slit" : "lancet", length / 2)]
      : [];
  }

  return look.battlements
    ? castleFittings(storey, length, chance)
    : houseFittings(storey, length, isPaved(town, beside), chance);
};
