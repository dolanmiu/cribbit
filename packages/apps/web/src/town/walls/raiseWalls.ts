import {
  type Block,
  isLand,
  isPaved,
  lookAt,
  outOf,
  type PlotId,
  type Side,
  sideEnds,
  sides,
  type Town,
  type TownGrid,
  type Vec2,
} from "@cribbit/crib/ground";

import { townColours, wallsOf } from "../look/paints";
import { placeOn, type Span, type Stand, wayFrom } from "../sheet/shapes";
import type { Sheets, Stuff } from "../sheet/sheet";
import { footOf, townSize } from "../size";
import { hasClimber, raiseClimber } from "./climber";
import { cutPieces, cutTops } from "./cutTops";
import type { Fitting } from "./facades";
import { fillOpening } from "./openings/fillOpening";
import { partyEnds } from "./partyEnds";
import { timberWall } from "./timberWall";
import { type FaceEnds, type WallLines, wallOver } from "./wallLines";
import { wallRun } from "./wallRun";

/** What there are holes in a wall for, which is all but what's hung on it. */
const holesIn = (fittings: readonly Fitting[]): Fitting[] =>
  fittings.filter(({ kind }) => kind !== "banner");

/** What raising any wall of a house needs to know of the town round it. */
export type Site = {
  readonly grid: TownGrid;
  readonly town: Town;
  /** Where the walls run at each storey. */
  readonly lines: (storey: number) => WallLines;
  readonly fittings: (storey: number, plot: PlotId, side: Side) => readonly Fitting[];
  /** How far along its house's outline each side starts, for the courses of brick to follow on. */
  readonly run: (storey: number, plot: PlotId, side: Side) => number;
  /** Whether a block is an upstairs framed in timber, which juts out over what's below. */
  readonly isTimbered: (block: Block) => boolean;
};

/** A plot's side to build on: along it anticlockwise, and out over it. */
export const standOn = (grid: TownGrid, plot: PlotId, side: Side): Stand => {
  const [from] = sideEnds(grid, plot, side);
  const out = outOf(grid, plot, side);

  return { at: from, along: { x: -out.z, z: out.x }, out };
};

/** How far along a stand a place on the ground is. */
export const alongOf = ({ at, along }: Stand, { x, z }: Vec2): number => {
  return (x - at.x) * along.x + (z - at.z) * along.z;
};

export type WallFace = {
  readonly ends: FaceEnds;
  /** How far out from the line it is; negative for the inside of a wall. */
  readonly depth: number;
  readonly up: Span;
  readonly holes: readonly { readonly along: Span; readonly up: Span }[];
  readonly colour: string;
  readonly stuff: Stuff;
  readonly run: number;
};

/** One face of a wall, with its holes left out: whole between them, and in part over and under each. */
export const wallFace = (sheets: Sheets, stand: Stand, face: WallFace): void => {
  const { ends, depth, up, holes, colour, stuff, run } = face;
  const [start, end] = [alongOf(stand, ends[0]), alongOf(stand, ends[1])];
  const facing = wayFrom(stand, 0, 0, depth < 0 ? -1 : 1);
  const patch = ([a, b]: Span, [low, high]: Span) => {
    if (b - a > 1e-4 && high - low > 1e-4) {
      sheets.face(stuff, {
        corners: [
          placeOn(stand, a, low, depth),
          placeOn(stand, b, low, depth),
          placeOn(stand, b, high, depth),
          placeOn(stand, a, high, depth),
        ],
        facing,
        colour,
        solid: true,
        uvs: [
          [run + a, low],
          [run + b, low],
          [run + b, high],
          [run + a, high],
        ],
      });
    }
  };
  let from = start;

  for (const hole of holes) {
    patch([from, hole.along[0]], up);
    patch(hole.along, [up[0], hole.up[0]]);
    patch(hole.along, [hole.up[1], up[1]]);
    [, from] = hole.along;
  }

  patch([from, end], up);
};

/** A flat piece, looking up or down. */
export const flat = (
  sheets: Sheets,
  corners: readonly Vec2[],
  y: number,
  colour: string,
  up: 1 | -1 = 1,
  stuff: Stuff = "plain",
): void => {
  sheets.face(stuff, {
    corners: corners.map(({ x, z }) => [x, y, z] as const),
    facing: [0, up, 0],
    colour,
  });
};

/** A band standing out from the foot or the top of an outside wall, with a ledge along its top. */
const band = (
  sheets: Sheets,
  { lines, grid }: Site,
  { plot, storey }: Block,
  side: Side,
  {
    up,
    out,
    colour,
    gaps,
  }: {
    readonly up: Span;
    readonly out: number;
    readonly colour: string;
    readonly gaps: readonly Span[];
  },
): void => {
  const stand = standOn(grid, plot, side);
  const walls = lines(storey);
  const ends = walls.face(plot, side, out);

  wallFace(sheets, stand, {
    ends,
    depth: out,
    up,
    holes: gaps.map((along) => ({ along, up })),
    colour,
    stuff: "plain",
    run: 0,
  });

  const [near, far] = walls.face(plot, side, townSize.wall);

  flat(sheets, [near, far, ends[1], ends[0]], up[1], colour);
};

/** An outside wall of a house, from the ground or on top of the storey below. */
const outerWall = (sheets: Sheets, site: Site, block: Block, side: Side): void => {
  const { grid, town, lines, fittings, run } = site;
  const { plot, storey } = block;
  const look = lookAt(town, plot, storey);

  if (look === null) {
    return;
  }

  const stand = standOn(grid, plot, side);
  const base = footOf(storey);
  // Each storey's walls start a sliver down, where the last one's stop.
  const up: Span = [
    storey === 0 ? townSize.sunk : base - townSize.sliver,
    footOf(storey + 1) - townSize.sliver,
  ];
  const party = wallOver(grid, town, storey, plot, side) === "party";
  const inWall = party && storey > 0 ? [] : fittings(storey, plot, side);
  const holes = holesIn(inWall).map((fitting): { along: Span; up: Span } => ({
    along: fitting.along,
    up: [fitting.up[0] + base, fitting.up[1] + base],
  }));

  // A wall shared with the neighbours is theirs from the line between them.
  const depth = party ? 0 : townSize.wall;

  wallFace(sheets, stand, {
    ends: lines(storey).face(plot, side, depth),
    depth,
    up,
    holes,
    ...wallsOf(look),
    run: run(storey, plot, side),
  });

  // It's only ever seen with their house open, and has nothing on it.
  if (party) {
    return;
  }

  for (const fitting of inWall) {
    fillOpening(sheets, stand, fitting, { base, paint: look.paint, inside: storey === 0 });
  }

  band(sheets, site, block, side, {
    up: [up[1] - townSize.band.deep, up[1]],
    out: townSize.band.out,
    colour: townColours.trim,
    gaps: [],
  });

  if (storey === 0) {
    const name = `${plot}/${side}`;
    const beside = grid.plots[plot].beside[side];

    if (isLand(town, beside) && !isPaved(town, beside) && hasClimber(name)) {
      const ends = lines(storey)
        .face(plot, side, townSize.wall)
        .map((at) => alongOf(stand, at));

      raiseClimber(sheets, stand, name, [ends[0], ends[1]], holes);
    }

    band(sheets, site, block, side, {
      up: [townSize.sunk, townSize.footing.high],
      out: townSize.footing.out,
      colour: townColours.footing,
      gaps: inWall
        .filter(({ kind }) => kind === "door" || kind === "gate")
        .map(({ along: [a, b] }): Span => [a - townSize.frame, b + townSize.frame]),
    });
  }
};

/**
 * The inside of a ground floor wall, plastered, and what it looks like cut
 * through: what's seen of a house once it's opened up to look in.
 */
const innerWall = (
  sheets: Sheets,
  { grid, town, lines, fittings }: Site,
  { plot }: Block,
  side: Side,
  party: boolean,
): void => {
  const stand = standOn(grid, plot, side);
  const walls = lines(0);
  const inside = walls.face(plot, side, -townSize.wall);
  const holes = holesIn(fittings(0, plot, side));
  const look = lookAt(town, plot, 0);

  wallFace(sheets, stand, {
    ends: inside,
    depth: -townSize.wall,
    up: [0, footOf(1) - townSize.sliver],
    holes,
    colour: townColours.plaster,
    stuff: "plain",
    run: 0,
  });

  if (look !== null) {
    const outside = walls.face(plot, side, party ? 0 : townSize.wall);

    cutTops(
      sheets,
      cutPieces(stand, [outside, sideEnds(grid, plot, side), inside], holes),
      wallsOf(look).colour,
    );
  }
};

/** Puts up the walls of one block, outside and in. */
export const raiseWalls = (sheets: Sheets, site: Site, block: Block): void => {
  const { grid, town, fittings } = site;
  const { plot, storey } = block;

  for (const side of sides) {
    const wall = wallOver(grid, town, storey, plot, side);

    if (wall === null) {
      continue;
    }

    sheets.wall(wallRun(grid, town, storey, plot, side, holesIn(fittings(storey, plot, side))));

    if (wall === "party") {
      partyEnds(sheets, site, block, side);
    }

    if (wall === "outer" && site.isTimbered(block)) {
      timberWall(sheets, site, block, side);
    } else {
      outerWall(sheets, site, block, side);
    }

    if (storey === 0) {
      innerWall(sheets, site, block, side, wall === "party");

      // Neighbours share a wall, so whichever counts first hangs the door in it.
      const beside = grid.plots[plot].beside[side];
      const look = lookAt(town, plot, 0);

      if (wall === "party" && beside !== null && plot < beside && look !== null) {
        for (const fitting of fittings(0, plot, side)) {
          fillOpening(sheets, standOn(grid, plot, side), fitting, {
            base: 0,
            paint: look.paint,
            inside: true,
          });
        }
      }
    }
  }

  sheets.wall(null);
};
