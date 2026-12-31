import {
  chanceOf,
  distance,
  drumOf,
  isBuilt,
  isLand,
  isPaved,
  lerp,
  lookAt,
  outOf,
  type PlotId,
  type Side,
  sideEnds,
  sides,
  type Town,
  type TownGrid,
  type Vec2,
} from "@punktown/crib/ground";

import type { Trimming } from "./greenery";

/** How far out from the line of a wall what's planted along it stands. */
const outBy = 0.24;

/** Somewhere along the foot of a wall: its share of the way along, and how likely something grows there. */
const spots = [
  { share: 0.14, likely: 0.62 },
  { share: 0.5, likely: 0.4 },
  { share: 0.86, likely: 0.62 },
] as const;

/** What grows by a wall, commonest first, up to each share of the time. */
const grows = [
  { kind: "bush", upTo: 0.66 },
  { kind: "spires", upTo: 0.84 },
  { kind: "flowers", upTo: 1 },
] as const satisfies readonly { kind: Trimming["kind"]; upTo: number }[];

/** How often there's a rain butt by the end of a wall instead, where the pipe comes down. */
const butts = 0.12;

/** The foot of a building's wall, some of the way along one side of its plot. */
const footAt = (grid: TownGrid, town: Town, plot: PlotId, side: Side, share: number): Vec2 => {
  const along = lerp(...sideEnds(grid, plot, side), share);

  if (lookAt(town, plot, 0)?.round !== true) {
    const out = outOf(grid, plot, side);

    return { x: along.x + out.x * outBy, z: along.z + out.z * outBy };
  }

  const { at, radius } = drumOf(grid, town, plot, 0);

  return lerp(at, along, (radius + outBy) / Math.max(0.1, distance(at, along)));
};

/**
 * What comes up along the feet of walls: bushes and flowers on grass, and pots
 * stood out on paving, always clear of the doors.
 */
export const plantsByWalls = (
  grid: TownGrid,
  town: Town,
  doors: ReadonlySet<string>,
): Trimming[] => {
  return grid.plots
    .filter(({ id }) => isBuilt(town, id, 0) && isLand(town, id))
    .flatMap(({ id: plot, beside }) =>
      sides
        .filter((side) => isLand(town, beside[side]) && !isBuilt(town, beside[side], 0))
        .flatMap((side) => {
          const name = `${plot}/${side}`;
          const paved = isPaved(town, beside[side]);

          return spots
            .filter(({ share }) => !doors.has(name) || share !== 0.5)
            .filter(
              ({ share, likely }) =>
                chanceOf(`grows ${name} ${share}`) < (paved ? likely * 0.3 : likely),
            )
            .map(({ share }): Trimming => {
              const chance = chanceOf(`plant ${name} ${share}`);
              const kind = grows.find(({ upTo }) => chance <= upTo)?.kind ?? "bush";

              const isButt = share !== 0.5 && chanceOf(`butt ${name} ${share}`) < butts;

              return {
                kind: isButt ? "barrel" : paved ? "pot" : kind,
                at: footAt(grid, town, plot, side, share),
              };
            });
        }),
    );
};
