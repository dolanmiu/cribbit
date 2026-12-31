import { type Block, lerp, lookAt, type Side, sideEnds } from "@punktown/crib/ground";

import { wellsOn } from "../floors/wells";
import { plasterOf, townColours, wallsOf } from "../look/paints";
import type { Sheets } from "../sheet/sheet";
import { footOf, townSize } from "../size";
import { cutPieces, cutTops } from "./cutTops";
import { ledge, ledgeReach, ledgeWave } from "./ledges";
import { holesOver, type Site, standOn, wallFace } from "./raiseWalls";
import { sideLength } from "./wallLines";

/** How far apart along a wall the places are that the wavy edge of a floor is drawn between. */
const ledgeStep = 0.12;

/** What's left of the floor along the inside of an upstairs wall, meeting the next wall's in the corner. */
const wallLedge = (
  sheets: Sheets,
  { grid, lines, flights }: Site,
  { plot, storey }: Block,
  side: Side,
): void => {
  const { out } = standOn(grid, plot, side);
  const [inner, edge] = [townSize.wall, townSize.wall + ledgeReach].map((depth) =>
    lines(storey).face(plot, side, -depth),
  );
  const steps = Math.max(2, Math.ceil(sideLength(grid, plot, side) / ledgeStep));

  ledge(
    sheets,
    storey,
    Array.from({ length: steps + 1 }, (_, step) => {
      const share = step / steps;
      const on = lerp(...edge, share);
      // Straight by its ends, where it runs on into the next one.
      const by = ledgeWave(on) * Math.min(1, share * 6, (1 - share) * 6);

      return {
        wall: lerp(...inner, share),
        edge: { x: on.x - out.x * by, z: on.z - out.z * by },
      };
    }),
    wellsOn(flights, storey),
  );
};

/**
 * The inside of a wall, plastered, and what it looks like cut through: what's
 * seen of a house once it's opened up to look in. Where it goes on up from the
 * storey below, it has what's left of the floor along it.
 */
export const innerWall = (
  sheets: Sheets,
  site: Site,
  block: Block,
  side: Side,
  party: boolean,
): void => {
  const { grid, town, lines } = site;
  const { plot, storey } = block;
  const stand = standOn(grid, plot, side);
  const walls = lines(storey);
  const base = footOf(storey);
  const inside = walls.face(plot, side, -townSize.wall);
  const holes = holesOver(site, block, side);
  const look = lookAt(town, plot, storey);

  wallFace(sheets, stand, {
    ends: inside,
    depth: -townSize.wall,
    up: [base, footOf(storey + 1) - townSize.sliver],
    holes,
    colour: townColours.plaster,
    stuff: "plain",
    run: 0,
  });

  if (look !== null) {
    const timbered = site.isTimbered(block);
    const thick = townSize.wall + (timbered ? townSize.timber.juts : 0);
    const outside = walls.face(plot, side, party ? 0 : thick);

    cutTops(
      sheets,
      cutPieces(stand, [outside, sideEnds(grid, plot, side), inside], holes),
      timbered ? plasterOf(look.paint) : wallsOf(look).colour,
    );
  }

  if (storey > site.wallRun(storey, plot, side).from) {
    wallLedge(sheets, site, block, side);
  }
};
