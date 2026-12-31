import {
  type Block,
  chanceOf,
  isBuilt,
  isJoined,
  lookAt,
  type Side,
  sides,
} from "@punktown/crib/ground";

import { townColours, wallsOf } from "../look/paints";
import { battlement } from "../rounds/drumTops";
import { box, placeOn, type Span } from "../sheet/shapes";
import type { Sheets } from "../sheet/sheet";
import { footOf, townSize } from "../size";
import { handrail, railHigh } from "../trimmings/handrail";
import { trailOver } from "../trimmings/trailing";
import { alongOf, flat, type Site, standOn, wallFace } from "../walls/raiseWalls";
import { sideLength } from "../walls/wallLines";
import { plantingSpots, plantRoof } from "./roofGarden";

/** About how far apart merlons are, middle to middle. */
const merlonsApart = 0.36;

/** How many lengths of battlements have a garden behind them that has got out over the top. */
const overgrown = 0.6;

/** A length of battlements along one side of a castle: a parapet out on corbels, and merlons along it. */
const parapetAlong = (sheets: Sheets, site: Site, { plot, storey }: Block, side: Side): void => {
  const { grid, town, lines, run } = site;
  const look = lookAt(town, plot, storey);

  if (look === null) {
    return;
  }

  const { out, back, parapet, merlon, corbel } = battlement;
  const { stuff, colour } = wallsOf(look);
  const stand = standOn(grid, plot, side);
  const walls = lines(storey);
  const top = footOf(storey + 1) - townSize.sliver;
  const outside = townSize.wall + out;
  const inside = -back;
  const foot = top - 0.09;
  const outer = walls.face(plot, side, outside);
  const inner = walls.face(plot, side, inside);
  const face = (depth: number, up: Span) =>
    wallFace(sheets, stand, {
      ends: depth > 0 ? outer : inner,
      depth,
      up,
      holes: [],
      colour,
      stuff,
      run: run(storey, plot, side),
    });

  face(outside, [foot, top + parapet]);
  face(inside, [top, top + parapet]);
  flat(sheets, [outer[0], outer[1], inner[1], inner[0]], top + parapet, townColours.battlement);
  flat(
    sheets,
    [outer[0], outer[1], ...[...walls.face(plot, side, 0.01)].reverse()],
    foot,
    colour,
    -1,
  );

  const length = sideLength(grid, plot, side);
  const merlons = Math.max(2, Math.round(length / merlonsApart));
  const apart = length / merlons;

  for (let index = 0; index < merlons; index += 1) {
    const middle = (index + 0.5) * apart;

    box(sheets, stand, {
      along: [middle - apart * 0.29, middle + apart * 0.29],
      up: [top + parapet, top + parapet + merlon],
      out: [inside, outside],
      colour,
      stuff,
      without: ["bottom"],
    });
    box(sheets, stand, {
      along: [middle - corbel.wide / 2, middle + corbel.wide / 2],
      up: [foot - corbel.deep, foot],
      out: [townSize.wall, townSize.wall + out * 0.75],
      colour: townColours.battlement,
      without: ["back", "top"],
    });
  }

  if (chanceOf(`overgrown ${plot}/${side}`) < overgrown) {
    trailOver(sheets, stand, {
      name: `parapet ${plot}/${side}`,
      along: [0, length],
      over: top + parapet,
      out: outside + 0.01,
      longest: 0.42,
    });
  }

  // Closes the ends of a run that stops against a taller wall.
  for (const [at, ends] of [
    [alongOf(stand, outer[0]), alongOf(stand, inner[0])],
    [alongOf(stand, outer[1]), alongOf(stand, inner[1])],
  ]) {
    sheets.face("plain", {
      corners: [
        placeOn(stand, at, foot, outside),
        placeOn(stand, ends, foot, inside),
        placeOn(stand, ends, top + parapet, inside),
        placeOn(stand, at, top + parapet, outside),
      ],
      facing: [0, 1, 0],
      colour: townColours.battlement,
    });
  }
};

/** A terrace along one side of a house's top, round the foot of the tower going up from it: a ledge, and a railing. */
const terraceAlong = (
  sheets: Sheets,
  { grid }: Site,
  { plot, storey }: Block,
  side: Side,
): void => {
  const stand = standOn(grid, plot, side);
  const length = sideLength(grid, plot, side);
  const top = footOf(storey + 1);

  box(sheets, stand, {
    along: [0, length],
    up: [top - 0.05, top + 0.03],
    out: [-0.08, townSize.wall + 0.05],
    colour: townColours.trim,
  });

  for (const u of [0.03, length - 0.03]) {
    box(sheets, stand, {
      along: [u - 0.035, u + 0.035],
      up: [top, top + railHigh + 0.05],
      out: [-0.085, -0.015],
      colour: townColours.trim,
      without: ["bottom"],
    });
  }

  handrail(sheets, stand, length, top);
  trailOver(sheets, stand, {
    name: `terrace ${plot}/${side} ${storey}`,
    along: [0, length],
    over: top + 0.02,
    out: townSize.wall + 0.06,
    longest: 0.34,
  });
};

/**
 * Tops a square block that isn't roofed: a castle with a walk along its walls
 * behind battlements, or a house a tower goes on up from with a terrace round
 * its foot. Castles side by side share the one walk, whatever they're painted.
 */
export const raiseFlatTop = (sheets: Sheets, site: Site, block: Block): void => {
  const { grid, town } = site;
  const { plot, storey } = block;
  const look = lookAt(town, plot, storey);
  const above = lookAt(town, plot, storey + 1);

  if (look === null || look.round || (above !== null && !above.round)) {
    return;
  }

  if (!look.battlements && above === null) {
    return;
  }

  const { corners, beside } = grid.plots[plot];

  flat(
    sheets,
    corners.map((corner) => grid.points[corner]),
    footOf(storey + 1) - townSize.sliver / 2,
    look.battlements ? townColours.turf : townColours.paving,
    1,
    look.battlements ? "turf" : "plain",
  );

  if (look.battlements && above === null) {
    plantRoof(sheets, plot, plantingSpots(grid, plot), footOf(storey + 1));
  }

  for (const side of sides) {
    const next = lookAt(town, beside[side], storey);
    const carriesOn =
      isJoined(town, plot, beside[side], storey) ||
      isBuilt(town, beside[side], storey + 1) ||
      (look.battlements ? next?.battlements === true || next?.round === true : next !== null);

    if (!carriesOn) {
      (look.battlements ? parapetAlong : terraceAlong)(sheets, site, block, side);
    }
  }
};
