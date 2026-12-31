import type { Patch, Vec2 } from "@punktown/crib/ground";

import { cutOut, isWithin } from "../floors/cutOut";
import { mixed, townColours } from "../look/paints";
import type { Sheets, Vec3 } from "../sheet/sheet";
import { footOf, townSize } from "../size";

const { reach, thick, wave } = townSize.ledge;

/** How far out from its wall a ledge comes at a place on the ground, against how far it does on the whole. */
export const ledgeWave = ({ x, z }: Vec2): number =>
  ((Math.sin(x * 5.3 + z * 2.1) + Math.sin(z * 6.7 - x * 3.4 + 1.3)) / 2) * wave;

/** A place along a ledge: where it meets its wall, and how far out into the room it comes there. */
export type LedgePlace = { readonly wall: Vec2; readonly edge: Vec2 };

/** How far out from a wall a ledge comes, but for the wave in it. */
export const ledgeReach = reach;

/**
 * What's left of an upstairs floor along a wall once its house is looked into
 * lower down: boards back from a wavy edge, thick enough to be a floor, with the
 * ceiling of the room below under them. The rest of it isn't there to be seen,
 * or it would hide that room. It's open wherever there are stairs up through it.
 */
export const ledge = (
  sheets: Sheets,
  storey: number,
  places: readonly LedgePlace[],
  wells: readonly Patch[],
): void => {
  const top = footOf(storey);
  const at = ({ x, z }: Vec2, y: number): Vec3 => [x, y, z];

  for (const [index, from] of places.slice(0, -1).entries()) {
    const to = places[index + 1];

    for (const across of cutOut([from.wall, to.wall, to.edge, from.edge], wells)) {
      sheets.face("boards", {
        corners: across.map((corner) => at(corner, top)),
        facing: [0, 1, 0],
        colour: townColours.floor,
        solid: true,
        uvs: across.map(({ x, z }) => [x, z]),
      });
      sheets.face("plain", {
        corners: across.map((corner) => at(corner, top - thick)),
        facing: [0, -1, 0],
        colour: townColours.plaster,
        solid: true,
      });
    }

    const middle = { x: (from.edge.x + to.edge.x) / 2, z: (from.edge.z + to.edge.z) / 2 };

    if (wells.some((well) => isWithin(well, middle))) {
      continue;
    }

    sheets.face("plain", {
      corners: [
        at(from.edge, top - thick),
        at(to.edge, top - thick),
        at(to.edge, top),
        at(from.edge, top),
      ],
      facing: [from.edge.x - from.wall.x, 0, from.edge.z - from.wall.z],
      colour: mixed(townColours.floor, townColours.trim, 0.5),
      solid: true,
    });
  }
};
