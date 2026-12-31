import { type Block, lookAt, type Side } from "@punktown/crib/ground";

import { plasterOf, townColours } from "../look/paints";
import { beam, box, type Span, type Stand } from "../sheet/shapes";
import type { Sheets } from "../sheet/sheet";
import { footOf, townSize } from "../size";
import type { Fitting } from "./facades";
import { fillOpening } from "./openings/fillOpening";
import { alongOf, flat, type Site, standOn, wallFace } from "./raiseWalls";

const { frame, sliver, wall } = townSize;
const { juts, post, proud, rail } = townSize.timber;

/** A plot's side to build an upstairs of timber on, out over the wall below it. */
export const juttedStand = (site: Site, { plot, storey }: Block, side: Side): Stand => {
  const stand = standOn(site.grid, plot, side);
  const by = site.isTimbered({ plot, storey }) ? juts : 0;

  return { ...stand, at: { x: stand.at.x + stand.out.x * by, z: stand.at.z + stand.out.z * by } };
};

/** How far apart the ends of the beams that carry an upstairs are. */
const joistsApart = 0.2;

/** The floor of an upstairs, out past the wall below, on the ends of the beams it's laid on. */
const jetty = (sheets: Sheets, site: Site, block: Block, side: Side, stand: Stand): void => {
  const { plot, storey } = block;
  const walls = site.lines(storey);
  const [near, far] = [wall, wall + juts].map((out) => walls.face(plot, side, out));
  const base = footOf(storey);

  flat(sheets, [near[0], near[1], far[1], far[0]], base - sliver, townColours.timber, -1);

  const [from, to] = far.map((at) => alongOf(stand, at));
  const joists = Math.max(2, Math.round((to - from - 0.1) / joistsApart));

  for (let joist = 0; joist <= joists; joist += 1) {
    const u = from + 0.05 + ((to - from - 0.1) * joist) / joists;

    box(sheets, stand, {
      along: [u - 0.035, u + 0.035],
      up: [base - 0.085, base],
      out: [wall - juts, wall + proud + 0.014],
      colour: townColours.timber,
      without: ["back", "top"],
    });
  }
};

/** The ends of a wall that juts out past the one next to it. */
const cheeks = (sheets: Sheets, site: Site, block: Block, side: Side, up: Span): void => {
  const { plot, storey } = block;
  const walls = site.lines(storey);
  const { along } = standOn(site.grid, plot, side);
  const [near, far] = [wall, wall + juts].map((out) => walls.face(plot, side, out));

  for (const end of [0, 1] as const) {
    const way = end === 0 ? -1 : 1;

    sheets.face("plaster", {
      corners: [
        [near[end].x, up[0], near[end].z],
        [far[end].x, up[0], far[end].z],
        [far[end].x, up[1], far[end].z],
        [near[end].x, up[1], near[end].z],
      ],
      facing: [along.x * way, 0, along.z * way],
      colour: townColours.timber,
    });
  }
};

/** The beams of a timbered wall: a frame round it and round each window, braced corner to corner between. */
const framework = (
  sheets: Sheets,
  stand: Stand,
  [start, end]: Span,
  [low, high]: Span,
  windows: readonly Fitting[],
  base: number,
): void => {
  const colour = townColours.timber;
  const out: Span = [wall, wall + proud];
  const middle = (start + end) / 2;
  const upright = (from: number) =>
    box(sheets, stand, {
      along: [from, from + post],
      up: [low, high],
      out,
      colour,
      without: ["back", "top", "bottom"],
    });
  const level = ([a, b]: Span, y: number, deep: number = rail) =>
    box(sheets, stand, {
      along: [a, b],
      up: [y, y + deep],
      out: [wall, wall + proud + 0.004],
      colour,
      without: ["back"],
    });
  // Where posts stand, by their left edges: at the ends, either side of each window, or halfway along a blank wall.
  const posts = [
    start,
    ...windows.flatMap(({ along: [a, b] }) => [a - frame - post, b + frame]),
    ...(windows.length === 0 && end - start > 0.9 ? [middle - post / 2] : []),
    end - post,
  ];

  posts.forEach(upright);
  level([start, end], low, rail + 0.02);
  level([start, end], high - rail);

  for (const {
    along: [a, b],
    up: [sill],
  } of windows) {
    const under = base + sill - frame - rail;

    level([a - frame, b + frame], under);
    beam(sheets, stand, [[(a + b) / 2, low] as const, [(a + b) / 2, under] as const], {
      wide: rail,
      out: [wall, wall + proud - 0.004],
      colour,
    });
  }

  for (let at = 0; at < posts.length - 1; at += 1) {
    const [a, b] = [posts[at] + post, posts[at + 1]];
    const isWindow = windows.some(({ along }) => along[0] > a - 0.01 && along[1] < b + 0.01);

    if (isWindow || b - a < 0.12) {
      continue;
    }

    // Braces lean in towards the middle of the wall, as props to hold it up would.
    const [foot, head] = (a + b) / 2 < middle ? [a, b] : [b, a];

    beam(sheets, stand, [[foot, low + rail] as const, [head, high - rail] as const], {
      wide: rail,
      out: [wall, wall + proud - 0.006],
      colour,
    });
  }
};

/**
 * An upstairs wall framed in timber: plaster between dark beams, jutting out
 * on the ends of its floor's beams over whatever holds it up.
 */
export const timberWall = (sheets: Sheets, site: Site, block: Block, side: Side): void => {
  const { town, lines, fittings, isTimbered } = site;
  const { plot, storey } = block;
  const look = lookAt(town, plot, storey);

  if (look === null) {
    return;
  }

  const stand = juttedStand(site, block, side);
  const base = footOf(storey);
  const up: Span = [base - sliver, footOf(storey + 1) - sliver];
  const windows = fittings(storey, plot, side);
  const walls = lines(storey);
  const faceAt = (out: number) =>
    walls.face(plot, side, out).map((at) => alongOf(stand, at)) as [number, number];

  wallFace(sheets, stand, {
    ends: walls.face(plot, side, wall + juts),
    depth: wall,
    up,
    holes: windows.map(({ along, up: [low, high] }) => ({ along, up: [low + base, high + base] })),
    colour: plasterOf(look.paint),
    stuff: "plaster",
    run: 0,
  });
  framework(sheets, stand, faceAt(wall + juts + proud), up, windows, base);
  cheeks(sheets, site, block, side, up);

  for (const fitting of windows) {
    fillOpening(sheets, stand, fitting, { base, paint: look.paint, behind: wall + juts });
  }

  if (!isTimbered({ plot, storey: storey - 1 })) {
    jetty(sheets, site, block, side, stand);
  }
};
