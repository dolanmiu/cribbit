import { chanceOf, lookAt, type PlotId, type Side } from "@punktown/crib/ground";

import { plasterOf, townColours, wallsOf } from "../look/paints";
import { beam, box, placeOn, type Span, type Stand, wayFrom } from "../sheet/shapes";
import { litPane, type Sheets, type Uv } from "../sheet/sheet";
import { footOf, townSize } from "../size";
import { pointedHead } from "../walls/openings/frames";
import { alongOf, type Site, standOn } from "../walls/raiseWalls";
import { juttedStand } from "../walls/timberWall";
import type { RoofPatch, RoofPlot } from "./roofLattice";

const { lift } = townSize.roof;
const { proud, rail } = townSize.timber;

/** How often there's somebody up in the attic. */
const upLate = 0.45;

/** A little window set on the face of a wall `out` from its stand, too small to look in through. */
export const atticWindow = (
  sheets: Sheets,
  stand: Stand,
  {
    along: [a, b],
    up: [low, high],
    out,
    pointed,
  }: {
    readonly along: Span;
    readonly up: Span;
    readonly out: number;
    readonly pointed: boolean;
  },
): void => {
  const [x, , z] = placeOn(stand, a, low, 0);
  const lit = chanceOf(`attic ${x.toFixed(1)} ${z.toFixed(1)}`) < upLate ? 1 : 0;

  box(sheets, stand, {
    along: [a - 0.03, b + 0.03],
    up: [low - 0.03, high + 0.03],
    out: [out, out + 0.02],
    colour: townColours.trim,
    without: ["back"],
  });
  sheets.face("glass", {
    corners: [
      placeOn(stand, a, low, out + 0.023),
      placeOn(stand, b, low, out + 0.023),
      placeOn(stand, b, high, out + 0.023),
      placeOn(stand, a, high, out + 0.023),
    ],
    facing: wayFrom(stand, 0, 0, 1),
    colour: townColours.glass,
    uvs: litPane(lit),
  });

  if (pointed) {
    pointedHead(sheets, stand, [a, b], high, 0.17, [out + 0.026]);
  }
};

/**
 * Closes the side of a roof that leans on a taller house next door, carrying
 * the wall between them on up to the tiles. The taller wall hides it until that
 * house is opened up, when there'd be nothing between you and the backs of the
 * tiles.
 */
export const partyGable = (
  sheets: Sheets,
  site: Site,
  { storey }: RoofPatch,
  { corners, middles }: RoofPlot,
  plot: PlotId,
  side: Side,
): void => {
  const { grid, town, lines, run } = site;
  const look = lookAt(town, plot, storey);

  if (look === null) {
    return;
  }

  const stand = standOn(grid, plot, side);
  const foot = footOf(storey + 1) - townSize.sliver;
  const [from, to] = lines(storey)
    .face(plot, side, 0)
    .map((at) => alongOf(stand, at));
  const eaves = footOf(storey + 1) + lift;
  const outline: readonly Uv[] = [
    [from, foot],
    [to, foot],
    [to, eaves + corners[(side + 1) % 4]],
    [(from + to) / 2, eaves + middles[side]],
    [from, eaves + corners[side]],
  ];

  const timbered = site.isTimbered({ plot, storey });

  sheets.face(timbered ? "plaster" : "brick", {
    corners: outline.map(([u, y]) => placeOn(stand, u, y, 0)),
    facing: wayFrom(stand, 0, 0, 1),
    colour: timbered ? plasterOf(look.paint) : wallsOf(look).colour,
    uvs: outline.map(([u, y]) => [u + run(storey, plot, side), y]),
    solid: true,
  });
};

/** The upright end of a roof: the wall carried on up to the ridge, with a little window in it. */
export const raiseGable = (
  sheets: Sheets,
  site: Site,
  { storey }: RoofPatch,
  plot: PlotId,
  side: Side,
  height: number,
): void => {
  const { town, lines, run } = site;
  const look = lookAt(town, plot, storey);

  if (look === null) {
    return;
  }

  const timbered = site.isTimbered({ plot, storey });
  const stand = juttedStand(site, { plot, storey }, side);
  const foot = footOf(storey + 1);
  const out = townSize.wall;
  const [from, to] = lines(storey)
    .face(plot, side, out + (timbered ? townSize.timber.juts : 0))
    .map((at) => alongOf(stand, at));
  const middle = (from + to) / 2;
  // The tiles come down as they hang out, so a wall that juts out after them is cut lower.
  const eaves = foot + lift - (timbered ? 0.095 : 0.045);
  const ridge = foot + height + lift - 0.02;
  const outline: readonly Uv[] = [
    [from, foot],
    [to, foot],
    [to, eaves],
    [middle, ridge],
    [from, eaves],
  ];

  sheets.face(timbered ? "plaster" : "brick", {
    corners: outline.map(([u, y]) => placeOn(stand, u, y, out)),
    facing: wayFrom(stand, 0, 0, 1),
    colour: timbered ? plasterOf(look.paint) : wallsOf(look).colour,
    uvs: outline.map(([u, y]) => [u + run(storey, plot, side), y]),
    solid: true,
  });

  if (timbered) {
    const timber = { wide: rail, out: [out, out + proud] as const, colour: townColours.timber };
    /** How far along a rafter is, as a share of the way up from the eaves to the ridge. */
    const rafter = (end: number, share: number): Uv => [
      end + (middle - end) * share,
      // Under the tiles, rather than up through them.
      eaves + (ridge - eaves) * share - rail * 0.8,
    ];

    for (const end of [from, to]) {
      beam(sheets, stand, [rafter(end, 0), rafter(end, 1)], timber);
      beam(sheets, stand, [[end + (middle - end) * 0.62, foot], rafter(end, 0.3)], timber);
    }
  }

  atticWindow(sheets, stand, {
    along: [middle - 0.08, middle + 0.08],
    up: [foot + 0.13, foot + 0.33],
    out: out + (timbered ? 0.006 : 0),
    pointed: false,
  });
};
