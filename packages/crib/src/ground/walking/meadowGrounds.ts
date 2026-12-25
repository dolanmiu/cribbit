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
import { flightBlockers } from "../stairs/flightGround";
import { noStairs, type Stairs, stairsOf } from "../stairs/stairs";
import { meadowGrid } from "../town/grid/meadowGrid";
import { type HomePlan, standingPlan } from "../town/homePlan";
import { shoreOf } from "../town/shore";
import { storeyOf } from "../town/storeys";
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

/** Everything critters walk over and round: what's in the way on each floor, and the stairs between them. */
export type WalkedFloors = {
  /** What they go round on each storey, the ground's first. */
  readonly blockers: readonly (readonly NavBlocker[])[];
  readonly stairs: Stairs;
};

/** Open ground with only `blockers` on it, and nothing upstairs. */
export const groundWith = (blockers: readonly NavBlocker[]): WalkedFloors => {
  return { blockers: [blockers], stairs: noStairs };
};

/**
 * Everything critters go round: the walls people have built and the stairs in
 * them, the furniture they've put out, the household's own things wherever
 * they've found a place, and the water's edge, which a critter crosses only
 * when there's no other way.
 */
export const cribFloors = (
  home: HomePlan,
  furniture: readonly PlacedFurniture[],
  yard: Yard,
): WalkedFloors => {
  const stairs = stairsOf(home, furniture);
  const top = Math.max(0, ...stairs.flights.map(({ storey }) => storey + 1));

  const blockers = Array.from({ length: top + 1 }, (_, storey): NavBlocker[] => {
    const plan = standingPlan(home, storey);

    return [
      ...navBlockers(plan),
      ...roomBlockers(plan, besideWall, byJamb),
      ...flightBlockers(stairs.flights, storey),
      ...furnitureBlockers(
        furniture.filter((piece) => storeyOf(piece) === storey),
        clearance,
      ),
      ...(storey === 0 ? [...yardBlockers(yard), ...shoreOf(meadowGrid, home.town)] : []),
    ];
  });

  return { blockers, stairs };
};
