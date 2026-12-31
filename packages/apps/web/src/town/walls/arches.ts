import {
  type Block,
  isBuilt,
  isDry,
  lookAt,
  type Side,
  sides,
  type Town,
  type TownGrid,
} from "@punktown/crib/ground";

import { townColours, wallsOf } from "../look/paints";
import { box, placeOn, type Span, type Stand, wayFrom } from "../sheet/shapes";
import { onFloor, type Sheets, type Uv } from "../sheet/sheet";
import { footOf, townSize } from "../size";
import { alongOf, flat, type Site, standOn } from "./raiseWalls";
import { inWater, isSquare, isUnder, sideLength, wallOver } from "./wallLines";

/** How many straight pieces an arch is drawn with. */
const archSteps = 10;

const archSize = { pier: 0.11, spring: 0.5, crown: 0.16 } as const;

/** A gatehouse's portcullis: drawn up, with its teeth still showing under the arch. */
const portcullis = { down: 0.44, bar: 0.03, apart: 0.16 } as const;

/** How far down whatever stands on `plot` goes: just into the ground, or on down through the water. */
const footingOf = (town: Town, plot: number): number => {
  return isDry(town, plot) ? townSize.sunk : townSize.seabed;
};

const hangPortcullis = (sheets: Sheets, stand: Stand, [a, b]: Span, crown: number): void => {
  const bars = Math.round((b - a) / portcullis.apart);
  const [low, high] = [crown - portcullis.down, crown + 0.06];
  const { bar } = portcullis;

  for (let upright = 1; upright < bars; upright += 1) {
    const u = a + ((b - a) * upright) / bars;

    box(sheets, stand, {
      along: [u - bar / 2, u + bar / 2],
      up: [low, high],
      out: [-bar / 2, bar / 2],
      colour: townColours.iron,
      without: ["top"],
    });
  }

  for (const y of [low + 0.09, low + 0.25]) {
    box(sheets, stand, {
      along: [a, b],
      up: [y, y + bar],
      out: [-bar / 2, bar / 2],
      colour: townColours.iron,
    });
  }
};

/** An arcade in the air stands on posts, down to the ground, the sea or whatever's built there. */
const standOnPosts = (
  sheets: Sheets,
  { grid, town }: Site,
  stand: Stand,
  { plot, storey }: Block,
  side: Side,
): void => {
  const { corners } = grid.plots[plot];

  for (const [u, corner] of [
    [0, corners[side]],
    [sideLength(grid, plot, side), corners[(side + 1) % 4]],
  ]) {
    const isBlocked = (at: number) =>
      grid.plots.some((each) => each.corners.includes(corner) && isBuilt(town, each.id, at));

    for (let at = storey - 2; at >= 0 && !isBlocked(at); at -= 1) {
      box(sheets, stand, {
        along: [u - 0.07, u + 0.07],
        up: [at === 0 ? footingOf(town, plot) : footOf(at), footOf(at + 1)],
        out: [-0.07, 0.07],
        colour: townColours.footing,
        without: ["top", "bottom"],
      });
    }
  }
};

/** One side of an arcade: a pier at each end, and the arch between, thick enough to walk under. */
const archOver = (sheets: Sheets, site: Site, block: Block, side: Side): void => {
  const { grid, town, lines } = site;
  const { plot, storey } = block;
  const look = lookAt(town, plot, storey);

  if (look === null) {
    return;
  }

  const under = storey - 1;
  const isInWater = under === inWater;
  const stand = standOn(grid, plot, side);
  const length = sideLength(grid, plot, side);
  const high = footOf(storey) - (storey === 0 ? 0 : townSize.sliver);
  const low = isInWater ? townSize.seabed : under === 0 ? footingOf(town, plot) : footOf(under);
  const [a, b] = [archSize.pier, length - archSize.pier];
  const crown = high - archSize.crown;
  const spring = isInWater ? townSize.sea + 0.28 : footOf(under) + archSize.spring;
  const curve = Array.from({ length: archSteps + 1 }, (_, step): Uv => {
    const turn = Math.PI * (1 - step / archSteps);

    return [
      (a + b) / 2 + (Math.cos(turn) * (b - a)) / 2,
      spring + Math.sin(turn) * (crown - spring),
    ];
  });
  // What stands in the water is quay stone, whatever's on top of it.
  const { stuff, colour } = isInWater
    ? { stuff: "stone" as const, colour: townColours.quay }
    : wallsOf(look);
  const walls = lines(under);

  for (const depth of [townSize.wall, -townSize.wall]) {
    const [start, end] = walls.face(plot, side, depth).map((at) => alongOf(stand, at));
    const facing = wayFrom(stand, 0, 0, Math.sign(depth));
    const outline = (corners: readonly Uv[]) =>
      sheets.face(stuff, {
        corners: corners.map(([u, y]) => placeOn(stand, u, y, depth)),
        facing,
        colour,
        uvs: corners,
      });

    outline([
      [start, low],
      [a, low],
      [a, high],
      [start, high],
    ]);
    outline([
      [b, low],
      [end, low],
      [end, high],
      [b, high],
    ]);

    for (const [index, from] of curve.slice(0, -1).entries()) {
      const to = curve[index + 1];

      outline([from, to, [to[0], high], [from[0], high]]);
    }
  }

  // The inside of the arch, up one pier, over, and down the other.
  const inside: readonly Uv[] = [[a, low], ...curve, [b, low]];

  for (const [index, from] of inside.slice(0, -1).entries()) {
    const to = inside[index + 1];
    const middle = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];

    sheets.face("plain", {
      corners: [
        placeOn(stand, from[0], from[1], townSize.wall),
        placeOn(stand, to[0], to[1], townSize.wall),
        placeOn(stand, to[0], to[1], -townSize.wall),
        placeOn(stand, from[0], from[1], -townSize.wall),
      ],
      facing: wayFrom(stand, (a + b) / 2 - middle[0], low - middle[1] - 0.01, 0),
      colour: isInWater ? townColours.footing : townColours.trim,
    });
  }

  if (look.battlements && under === 0) {
    hangPortcullis(sheets, stand, [a, b], crown);
  }

  standOnPosts(sheets, site, stand, block, side);
};

/** Whether a square block has a side or a corner sticking out past what it stands on. */
const isOverhanging = (grid: TownGrid, town: Town, { plot, storey }: Block): boolean => {
  return isUnder(town, plot, storey - 1) || (storey > 0 && !isSquare(town, plot, storey - 1));
};

/**
 * Holds up a block with nothing under it: a floor to it, and arches down each
 * open side, standing in the sea where that's what is below.
 */
export const raiseArches = (sheets: Sheets, site: Site, block: Block): void => {
  const { grid, town } = site;
  const { plot, storey } = block;

  if (!isSquare(town, plot, storey) || !isOverhanging(grid, town, block)) {
    return;
  }

  sheets.wall(onFloor(storey));
  flat(
    sheets,
    grid.plots[plot].corners.map((corner) => grid.points[corner]),
    footOf(storey) - (storey === 0 ? 0.02 : 0),
    townColours.floor,
    -1,
  );

  for (const side of sides) {
    if (wallOver(grid, town, storey - 1, plot, side) === "arch") {
      archOver(sheets, site, block, side);
    }
  }

  sheets.wall(null);
};
