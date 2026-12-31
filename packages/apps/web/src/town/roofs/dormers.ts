import {
  chanceOf,
  distance,
  lerp,
  lookAt,
  type PlotId,
  type Side,
  sideEnds,
  type TownGrid,
} from "@punktown/crib/ground";

import { paintLooks, plasterOf, townColours } from "../look/paints";
import { beam, box, placeOn, type Span, wayFrom } from "../sheet/shapes";
import type { Sheets, Vec3 } from "../sheet/sheet";
import { footOf, townSize } from "../size";
import type { Site } from "../walls/raiseWalls";
import { juttedStand } from "../walls/timberWall";
import { sideLength } from "../walls/wallLines";
import { atticWindow } from "./gables";
import type { RoofPatch, RoofPlot } from "./roofLattice";
import { slope } from "./tiles";

/**
 * A window up through a roof, under a little gable of its own. On a steep
 * tower it's a whole bay, hung out from the wall below on beams of its own; on
 * an ordinary roof only its head shows over the eaves.
 */
export type DormerSize = {
  readonly half: number;
  /** How far under the top of the wall it starts. */
  readonly below: number;
  /** How far out from the wall its face is. */
  readonly out: number;
  /** How high over the eaves its walls go, and its ridge over them. */
  readonly shoulder: number;
  readonly rise: number;
  readonly window: { readonly half: number; readonly up: Span; readonly pointed: boolean };
};

const bay: DormerSize = {
  half: 0.27,
  below: 0.74,
  out: 0.1,
  shoulder: 0.3,
  rise: 0.36,
  window: { half: 0.085, up: [0.22, 0.86], pointed: true },
};

const peep: DormerSize = {
  half: 0.2,
  // Down to the top of the wall, so nothing shows between the two.
  below: 0.08,
  out: 0.02,
  shoulder: 0.2,
  rise: 0.2,
  window: { half: 0.09, up: [0.12, 0.29], pointed: false },
};

/** How often a side with room for a dormer has one. */
const chances = { bay: 0.85, peep: 0.4 } as const;

/** A roof any shallower than this, or a side any shorter, has no room for one. */
const room = { centre: 0.5, side: 1.05 } as const;

/** What dormer a roof has over one side of a plot, if any. */
export const dormerOver = (
  grid: TownGrid,
  { storey, spire }: RoofPatch,
  { edges, gables, centre }: RoofPlot,
  plot: PlotId,
  side: Side,
): DormerSize | null => {
  const isRoomy =
    edges[side] === "eave" &&
    !gables[side] &&
    centre >= room.centre &&
    sideLength(grid, plot, side) >= room.side;
  const chance = chanceOf(`dormer ${storey} ${plot} ${side}`);

  return !isRoomy || chance > (spire ? chances.bay : chances.peep) ? null : spire ? bay : peep;
};

/** The stretch of eaves a dormer comes up through, as shares of the way along its side. */
export const dormerGap = (length: number, { half }: DormerSize): Span => {
  return [0.5 - half / length, 0.5 + half / length];
};

/** Whether a dormer is a bay with a window of its own, which leaves no room for one in the wall under it. */
export const isBay = (dormer: DormerSize | null): boolean => dormer === bay;

/** Raises a dormer in the middle of one side of a roof. */
export const raiseDormer = (
  sheets: Sheets,
  site: Site,
  { storey }: RoofPatch,
  { centre }: RoofPlot,
  { plot, side }: { readonly plot: PlotId; readonly side: Side },
  { half, below, out: hung, shoulder, rise, window }: DormerSize,
): void => {
  const { grid, town } = site;
  const look = lookAt(town, plot, storey);

  if (look === null) {
    return;
  }

  const isTimbered = site.isTimbered({ plot, storey });
  const stand = juttedStand(site, { plot, storey }, side);
  const juts = isTimbered ? townSize.timber.juts : 0;
  const middle = sideLength(grid, plot, side) / 2;
  const eaves = footOf(storey + 1) + townSize.roof.lift;
  const foot = eaves - below;
  const face = townSize.wall + hung;
  const [shoulders, ridge] = [eaves + shoulder, eaves + shoulder + rise];
  const deep = distance(lerp(...sideEnds(grid, plot, side), 0.5), grid.plots[plot].middle);
  /** Where the roof behind comes up to a height, which is where the dormer runs into it. */
  const roofAt = (y: number) => -juts - Math.max(0, ((y - eaves) / centre) * deep) - 0.03;
  const at = (u: number, y: number, d: number) => placeOn(stand, middle + u, y, d);
  const colour = plasterOf(look.paint);
  const { timber } = townColours;

  sheets.face("plaster", {
    corners: [
      at(-half, foot, face),
      at(half, foot, face),
      at(half, shoulders, face),
      at(0, ridge, face),
      at(-half, shoulders, face),
    ],
    facing: wayFrom(stand, 0, 0, 1),
    colour,
  });

  for (const way of [-1, 1] as const) {
    const u = half * way;
    // Its roof runs on past its walls at the same slope.
    const edge = half + 0.08;
    const drip = ridge - (rise / half) * edge;
    const [front, up] = [face + 0.09, 0.03];
    const tiles: readonly Vec3[] = [
      at(0, ridge + up, front),
      at(edge * way, drip + up, front),
      at(edge * way, drip + up, roofAt(drip)),
      at(0, ridge + up, roofAt(ridge)),
    ];

    sheets.face("plaster", {
      corners: [
        at(u, foot, face),
        at(u, shoulders, face),
        at(u, shoulders, roofAt(shoulders)),
        at(u, eaves, roofAt(eaves)),
        at(u, foot, townSize.wall - 0.01),
      ],
      facing: wayFrom(stand, way, 0, 0),
      colour,
    });
    slope(sheets, tiles, { stuff: "tiles", colour: paintLooks[look.paint].roof });
    sheets.face("plain", { corners: tiles, facing: [0, -1, 0], colour: townColours.trim });
    beam(
      sheets,
      { ...stand, at: { x: at(0, 0, 0)[0], z: at(0, 0, 0)[2] } },
      [[edge * way, drip] as const, [0, ridge] as const],
      { wide: 0.07, out: [face + 0.05, front], colour: timber },
    );
    box(sheets, stand, {
      along: [middle + u - 0.025, middle + u + 0.025],
      up: [foot, shoulders],
      out: [face, face + 0.012],
      colour: timber,
      without: ["back"],
    });
  }

  const middleOf = (size: number): Span => [middle - size, middle + size];

  atticWindow(sheets, stand, {
    along: middleOf(window.half),
    up: window.up.map((y) => foot + y) as [number, number],
    out: face,
    pointed: window.pointed,
  });

  if (hung < bay.out) {
    return;
  }

  // A bay hangs out over nothing, so it's carried on a sill with the ends of its beams under it.
  box(sheets, stand, {
    along: middleOf(half + 0.05),
    up: [foot - 0.05, foot + 0.02],
    out: [townSize.wall, face + 0.04],
    colour: timber,
    without: ["back"],
  });

  for (const u of [-0.22, -0.075, 0.075, 0.22]) {
    box(sheets, stand, {
      along: [middle + u - 0.028, middle + u + 0.028],
      up: [foot - 0.11, foot - 0.05],
      out: [townSize.wall, face + 0.01],
      colour: timber,
      without: ["back", "top"],
    });
  }
};
