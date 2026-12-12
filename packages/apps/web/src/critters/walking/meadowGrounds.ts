import type { Vec2 } from "../../building/geometry/vec2";
import { fixtureOutline } from "../../building/lot/fixtures";
import type { Area } from "../../building/lot/lot";
import { meadowLot, walkedRound } from "../../building/lot/meadowLot";
import type { NavBlocker } from "../../building/navigation/navBlockers";
import type { PlacedFurniture } from "../../furniture/footprint";
import { furnitureBlockers } from "../../furniture/furnitureBlockers";
import { needSpots } from "../places/needSpots";
import { stations } from "../places/stations";
import { deskReach, deskSize, deskSpot, outTray, taskBoard } from "../places/workYard";

/**
 * The ground critters walk over: the whole meadow, as the lot is, round the
 * pond, the hills and the trees. Path-finding samples it, so a critter can
 * reach a room the household built anywhere.
 */
export const meadowGrounds: Area = meadowLot;

/** How far a critter's middle keeps from anything it walks round, about half its width. */
const clearance = 0.3;

/** How far it keeps from the pond's edge, close enough to splash from the seats beside it. */
const pondClearance = 0.12;

/** The four sides of a rectangle, pushed out by `clearance`, as walls nobody can cross. */
const outline = (centre: Vec2, width: number, depth: number): NavBlocker[] => {
  const left = centre.x - width / 2 - clearance;
  const right = centre.x + width / 2 + clearance;
  const back = centre.z - depth / 2 - clearance;
  const front = centre.z + depth / 2 + clearance;
  const corners = [
    { x: left, z: back },
    { x: right, z: back },
    { x: right, z: front },
    { x: left, z: front },
  ];

  return corners.map((from, index) => ({
    from,
    to: corners[(index + 1) % corners.length],
  }));
};

/**
 * What stands in the meadow besides the walls the household builds: the task
 * board, the out-tray, the stations, the picnic table, a desk for each of
 * `household` critters, the furniture they've placed, and the meadow's own
 * scenery. Critters walk round these as they do round walls, and skirt the
 * pond closely, since they splash at its edge.
 */
export const groundBlockers = (
  household: number,
  furniture: readonly PlacedFurniture[] = [],
): NavBlocker[] => {
  const desks = Array.from({ length: household }, (_, slot) => {
    const spot = deskSpot(slot);

    return outline({ x: spot.x, z: spot.z + deskReach }, deskSize.width, deskSize.depth);
  });

  return [
    ...[taskBoard, outTray, ...Object.values(stations)].flatMap(({ at, size }) =>
      outline(at, size.width, size.depth),
    ),
    ...Object.values(needSpots).flatMap(({ blocks }) =>
      blocks === null ? [] : outline(blocks.at, blocks.width, blocks.depth),
    ),
    ...desks.flat(),
    ...furnitureBlockers(furniture, clearance),
    ...walkedRound.flatMap((fixture) =>
      fixtureOutline(fixture, fixture.name === "the pond" ? pondClearance : clearance),
    ),
  ];
};
