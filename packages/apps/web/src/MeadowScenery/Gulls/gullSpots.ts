import {
  chanceOf,
  isDry,
  isLand,
  lerp,
  lookAt,
  meadowGrid,
  outOf,
  sideEnds,
  sides,
  type Town,
  type Vec2,
} from "@punktown/crib/ground";

/** Where a gull has settled: on the water, or at the edge of the land. */
export type GullSpot = {
  readonly id: string;
  readonly at: Vec2;
  readonly facing: number;
  readonly afloat: boolean;
};

/** How often a bit of open sea has a gull on it, and a bit of quay. */
const often = { afloat: 0.03, perched: 0.055 } as const;

/** How far back from the edge of the quay one stands. */
const back = 0.13;

/** Gulls settle wherever nobody's built: a few on the water, and one here and there along the quays. */
export const gullSpots = (town: Town): GullSpot[] => {
  return meadowGrid.plots.flatMap(({ id, middle, beside }): GullSpot[] => {
    const chance = chanceOf(`gull ${id}`);
    const facing = chanceOf(`gull faces ${id}`) * Math.PI * 2;

    if (!isDry(town, id)) {
      return chance < often.afloat && lookAt(town, id, 1) === null
        ? [{ id: `afloat ${id}`, at: middle, facing, afloat: true }]
        : [];
    }

    const edge = sides.find((side) => !isDry(town, beside[side]));

    if (
      edge === undefined ||
      chance > often.perched ||
      !isLand(town, id) ||
      lookAt(town, id, 0) !== null
    ) {
      return [];
    }

    const out = outOf(meadowGrid, id, edge);
    const at = lerp(...sideEnds(meadowGrid, id, edge), 0.5);

    return [
      {
        id: `perched ${id}`,
        at: { x: at.x - out.x * back, z: at.z - out.z * back },
        facing,
        afloat: false,
      },
    ];
  });
};
