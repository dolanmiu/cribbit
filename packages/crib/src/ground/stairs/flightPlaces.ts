import { distance, dot, lerp, normalise, perpendicular, sub, type Vec2 } from "../geometry/vec2";
import { critterReach, householdScale } from "../scale";
import { drumFront, drumOf } from "../town/drums";
import { type PlotId, type Side, sideEnds, sides, type TownGrid } from "../town/grid/townGrid";
import { isBuilt, isJoined, lookAt, type Town } from "../town/town";
import { wallHalf } from "../town/walls";
import type { Flight } from "./flight";

/** Somewhere a flight could go, and the side of its plot it goes along. */
export type FlightPlace = { readonly flight: Flight; readonly side: Side };

/** How far from the line of a wall a critter on the stairs keeps, to have all of itself on this side of it. */
const offWall = critterReach * householdScale + wallHalf;

/** How much further it keeps from a tower built into the wall, which comes out over the line. */
const offTower = 0.1;

/** How far a flight goes over the floor: as long as there's room for, between a ladder and a hall's own stair. */
const runs = { least: 0.52, most: 1 } as const;

/** How far a winding one goes, and how much of the way round its tower it can take up. */
const windingRuns = { least: 0.5, most: 1.25, share: 0.45 } as const;

/** The tightest a flight can wind: with its steps coming to a point in the middle of its tower. */
const tightest = 0.2;

const hands = [1, -1] as const;

/** Whether there's a wall over a side of a plot on `storey`, rather than more of the same room. */
export const isWalledAt = (
  grid: TownGrid,
  town: Town,
  plot: PlotId,
  side: Side,
  storey: number,
): boolean => {
  return !isJoined(town, plot, grid.plots[plot].beside[side], storey);
};

/** Every way a straight flight could go up along the sides of a plot, inside its walls on both storeys. */
const straightPlaces = (
  grid: TownGrid,
  town: Town,
  plot: PlotId,
  storey: number,
): FlightPlace[] => {
  /** How far in from the line of a side a critter on the stairs has to keep. */
  const inFrom = (side: Side): number => {
    const beside = grid.plots[plot].beside[side];
    const walled = [storey, storey + 1].some((each) => isWalledAt(grid, town, plot, side, each));
    const towered = [storey, storey + 1].some((each) => lookAt(town, beside, each)?.round === true);

    return walled ? offWall + (towered ? offTower : 0) : 0.02;
  };

  return sides.flatMap((side) => {
    const [from, to] = sideEnds(grid, plot, side);
    const along = normalise(sub(to, from));
    const inward = perpendicular(along);
    const off = Math.max(offWall, inFrom(side));
    const start = { x: from.x + inward.x * off, z: from.z + inward.z * off };
    let [least, most] = [-Infinity, Infinity];

    // The part of the line along this side that's clear of every other.
    for (const other of sides.filter((each) => each !== side)) {
      const [corner, next] = sideEnds(grid, plot, other);
      const into = perpendicular(normalise(sub(next, corner)));
      const clear = dot(sub(start, corner), into) - inFrom(other);
      const rate = dot(along, into);

      if (rate > 1e-6) {
        least = Math.max(least, -clear / rate);
      } else if (rate < -1e-6) {
        most = Math.min(most, -clear / rate);
      } else if (clear < 0) {
        return [];
      }
    }

    const run = Math.min(runs.most, most - least);

    if (run < runs.least) {
      return [];
    }

    const middle = (least + most) / 2;
    const end = (sign: number): Vec2 => ({
      x: start.x + along.x * (middle + (sign * run) / 2),
      z: start.z + along.z * (middle + (sign * run) / 2),
    });

    return hands.map((hand): FlightPlace => {
      return {
        side,
        flight: {
          plot,
          storey,
          foot: end(-hand),
          along: { x: along.x * hand, z: along.z * hand },
          run,
          hand,
          round: null,
        },
      };
    });
  });
};

/** Every way a flight could wind up round the wall of a round tower, which one of the storeys is part of. */
const windingPlaces = (grid: TownGrid, town: Town, plot: PlotId, storey: number): FlightPlace[] => {
  const { middle } = grid.plots[plot];
  const nearestSide = Math.min(
    ...sides.map((side) => {
      const [from, to] = sideEnds(grid, plot, side);

      return dot(sub(middle, from), perpendicular(normalise(sub(to, from))));
    }),
  );
  const wall = Math.min(
    ...[storey, storey + 1].map((each) =>
      lookAt(town, plot, each)?.round === true
        ? drumOf(grid, town, plot, each).radius
        : nearestSide,
    ),
  );
  const radius = wall - offWall;
  const run = Math.min(windingRuns.most, radius * Math.PI * 2 * windingRuns.share);

  if (radius < tightest || run < windingRuns.least) {
    return [];
  }

  return sides.flatMap((side) => {
    const front = drumFront(grid, plot, side);

    return hands.map((hand): FlightPlace => {
      const angle = front - (hand * run) / radius / 2;
      const out = { x: Math.cos(angle), z: Math.sin(angle) };

      return {
        side,
        flight: {
          plot,
          storey,
          foot: { x: middle.x + out.x * radius, z: middle.z + out.z * radius },
          along: { x: -out.z * hand, z: out.x * hand },
          run,
          hand,
          round: middle,
        },
      };
    });
  });
};

/** Every way a flight could go up from `plot`'s floor on `storey` to the one above it, clear of its walls. */
export const flightPlaces = (
  grid: TownGrid,
  town: Town,
  plot: PlotId,
  storey: number,
): FlightPlace[] => {
  const looks = [storey, storey + 1].map((each) => lookAt(town, plot, each));

  if (!isBuilt(town, plot, storey) || !isBuilt(town, plot, storey + 1)) {
    return [];
  }

  return looks.some((look) => look?.round === true)
    ? windingPlaces(grid, town, plot, storey)
    : straightPlaces(grid, town, plot, storey);
};

/** The middle of the doorway over a side of a plot, on a round tower's own wall where it's one. */
export const doorAt = (grid: TownGrid, town: Town, plot: PlotId, side: Side): Vec2 => {
  if (lookAt(town, plot, 0)?.round !== true) {
    return lerp(...sideEnds(grid, plot, side), 0.5);
  }

  const { at, radius } = drumOf(grid, town, plot, 0);
  const angle = drumFront(grid, plot, side);

  return { x: at.x + Math.cos(angle) * radius, z: at.z + Math.sin(angle) * radius };
};

/** How near two places are, for telling whether steps are in the way of a door. */
export const nearestTo = (at: Vec2, places: readonly Vec2[]): number => {
  return Math.min(Infinity, ...places.map((place) => distance(at, place)));
};
