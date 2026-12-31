import { type Block, type Side } from "@punktown/crib/ground";

import { townColours } from "../look/paints";
import type { Sheets } from "../sheet/sheet";
import { footOf, townSize } from "../size";
import type { Site } from "./raiseWalls";
import { wallOver } from "./wallLines";

/**
 * Closes each end of a wall shared with the neighbours where it meets the
 * street, from the outside corner in to the line between them. Their own wall
 * fills the corner while their house is shut; with it opened up, there'd be a
 * slit there to see through.
 */
export const partyEnds = (
  sheets: Sheets,
  { grid, town, lines }: Site,
  { plot, storey }: Block,
  side: Side,
): void => {
  const walls = lines(storey);
  const shared = walls.face(plot, side, 0);
  const { middle } = grid.plots[plot];
  const [low, high] = [storey, storey + 1].map((each) => footOf(each) - townSize.sliver);

  for (const end of [0, 1] as const) {
    // Round the corner, whose own near end is where this one stops.
    const street = ((side + (end === 0 ? 3 : 1)) % 4) as Side;

    if (wallOver(grid, town, storey, plot, street) !== "outer") {
      continue;
    }

    const from = walls.face(plot, street, townSize.wall)[end === 0 ? 1 : 0];
    const to = shared[end];

    sheets.face("plain", {
      corners: [
        [from.x, low, from.z],
        [to.x, low, to.z],
        [to.x, high, to.z],
        [from.x, high, from.z],
      ],
      facing: [from.x - middle.x, 0, from.z - middle.z],
      colour: townColours.trim,
      solid: true,
    });
  }
};
