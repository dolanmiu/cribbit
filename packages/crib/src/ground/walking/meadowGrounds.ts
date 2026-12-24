import type { PlacedFurniture } from "../furniture/footprint";
import { furnitureBlockers } from "../furniture/furnitureBlockers";
import type { Vec2 } from "../geometry/vec2";
import type { Area } from "../lot/lot";
import { meadowLot } from "../lot/meadowLot";
import { type NavBlocker, navBlockers, roomBlockers } from "../navigation/navBlockers";
import { clearance } from "../places/elbowRoom";
import { deskReach, deskSize } from "../places/workYard";
import type { Yard } from "../places/yard";
import { critterReach, householdScale, toScale } from "../scale";
import { meadowGrid } from "../town/grid/meadowGrid";
import { type HomePlan, standingPlan } from "../town/homePlan";
import { shoreOf } from "../town/shore";
import { wallHalf } from "../town/walls";

/**
 * How far off the line of a wall critters walk, so none of one goes through
 * it: a hair less than the room they're given to sit in, or nobody could get up
 * from a chair by a wall.
 */
const besideWall = critterReach * householdScale + wallHalf - 0.02;

/** How far in from the sides of a doorway they keep: as much as leaves a sure way through. */
const byJamb = 0.15;

/**
 * The ground critters go about over: the whole meadow, land and sea.
 * Path-finding samples it, so a critter can reach a room built anywhere.
 */
export const meadowGrounds: Area = meadowLot;

/** Room to brush past a tree's trunk, under its boughs. */
const trunk = 0.3;

/** The ground a desk takes up. */
const deskGround = toScale(deskSize);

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

/** What of the household's own things critters walk round: its desks, its fittings and the trees. */
const yardBlockers = ({ desks, taskBoard, outTray, stations, breaks, trees }: Yard) => {
  const fittings = [taskBoard, outTray, ...Object.values(stations)];

  return [
    ...desks
      .filter(({ standing }) => standing)
      .flatMap(({ spot }) =>
        outline({ x: spot.x, z: spot.z + deskReach }, deskGround.width, deskGround.depth),
      ),
    ...fittings.flatMap((fitting) =>
      fitting === null ? [] : outline(fitting.at, fitting.size.width, fitting.size.depth),
    ),
    ...Object.values(breaks).flatMap(({ blocks }) =>
      blocks === null ? [] : outline(blocks.at, blocks.width, blocks.depth),
    ),
    ...trees.flatMap(({ at }) => outline(at, trunk, trunk)),
  ];
};

/**
 * Everything critters go round: the walls people have built, the furniture
 * they've put out, the household's own things wherever they've found a place,
 * and the water's edge, which a critter crosses only when there's no other way.
 */
export const cribBlockers = (
  home: HomePlan,
  furniture: readonly PlacedFurniture[],
  yard: Yard,
): NavBlocker[] => {
  const plan = standingPlan(home);

  return [
    ...navBlockers(plan),
    ...roomBlockers(plan, besideWall, byJamb),
    ...furnitureBlockers(furniture, clearance),
    ...yardBlockers(yard),
    ...shoreOf(meadowGrid, home.town),
  ];
};
