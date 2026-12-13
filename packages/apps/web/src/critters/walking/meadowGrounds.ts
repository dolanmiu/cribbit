import type { Vec2 } from "../../building/geometry/vec2";
import { fixtureOutline } from "../../building/lot/fixtures";
import type { Area } from "../../building/lot/lot";
import { meadowLot, walkedRound } from "../../building/lot/meadowLot";
import type { NavBlocker } from "../../building/navigation/navBlockers";
import type { PlacedFurniture } from "../../furniture/footprint";
import { furnitureBlockers } from "../../furniture/furnitureBlockers";
import { needSpots, pondBeach } from "../places/needSpots";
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
 * `blockers` with a gap cut out where they pass within `reach` of `at`, as a
 * way in: each side keeps whatever of it lies outside the gap.
 */
const withGap = (blockers: readonly NavBlocker[], at: Vec2, reach: number): NavBlocker[] => {
  return blockers.flatMap(({ from, to }) => {
    const along = { x: to.x - from.x, z: to.z - from.z };
    const off = { x: from.x - at.x, z: from.z - at.z };
    // Where along the side it comes within `reach`, from |from + t·along - at| = reach.
    const a = along.x ** 2 + along.z ** 2;
    const b = 2 * (off.x * along.x + off.z * along.z);
    const c = off.x ** 2 + off.z ** 2 - reach ** 2;
    const discriminant = b ** 2 - 4 * a * c;

    if (a === 0 || discriminant <= 0) {
      return [{ from, to }];
    }

    const enters = (-b - Math.sqrt(discriminant)) / (2 * a);
    const leaves = (-b + Math.sqrt(discriminant)) / (2 * a);
    const point = (t: number): Vec2 => ({ x: from.x + along.x * t, z: from.z + along.z * t });

    if (leaves <= 0 || enters >= 1) {
      return [{ from, to }];
    }

    return [
      ...(enters > 0 ? [{ from, to: point(enters) }] : []),
      ...(leaves < 1 ? [{ from: point(leaves), to }] : []),
    ];
  });
};

/**
 * What stands in the meadow besides the walls the household builds: the task
 * board, the out-tray, the stations, the picnic table, a desk for each of
 * `household` critters, the furniture they've placed, and the meadow's own
 * scenery. Critters walk round these as they do round walls, and skirt the
 * pond closely, since they splash at its edge, wading in only at its beach
 * for a swim.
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
      fixture.name === "the pond"
        ? withGap(fixtureOutline(fixture, pondClearance), pondBeach.at, pondBeach.reach)
        : fixtureOutline(fixture, clearance),
    ),
  ];
};
