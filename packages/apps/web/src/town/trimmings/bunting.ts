import {
  chanceOf,
  isBuilt,
  isPaved,
  lerp,
  mostStoreys,
  oppositeSide,
  outOf,
  type PlotId,
  type Side,
  sideEnds,
  type Town,
  type TownGrid,
  type Vec2,
} from "@punktown/crib/ground";

import { townColours, townHabits } from "../look/paints";
import { box, placeOn, type Stand } from "../sheet/shapes";
import type { Sheets, Vec3 } from "../sheet/sheet";
import { footOf, townSize } from "../size";

/** A string of flags or lanterns over a plot, between the houses either side of it. */
export type Bunting = {
  /** The plot it hangs over. */
  readonly over: PlotId;
  /** The side of it the string starts from; it ends on the one across. */
  readonly side: Side;
  readonly storey: number;
  /** The plots of the two houses it's tied to. */
  readonly between: readonly [PlotId, PlotId];
};

/** Lanes are where people hang flags; anywhere else has them only now and then. */
const oftenOver = { paved: 0.7, grass: 0.35 } as const;

/** Where houses face each other over a gap one plot wide, and so have flags strung across. */
export const buntingIn = (grid: TownGrid, town: Town): Bunting[] => {
  return grid.plots.flatMap(({ id, beside }) => {
    const often = isPaved(town, id) ? oftenOver.paved : oftenOver.grass;

    if (chanceOf(`bunting ${id}`) > often) {
      return [];
    }

    for (let storey = mostStoreys - 1; storey >= 1; storey -= 1) {
      for (const side of [0, 1] as const) {
        const ends = [beside[side], beside[oppositeSide(side)]] as const;
        const [from, to] = ends;
        const isClear = Array.from({ length: mostStoreys - storey }, (_, up) => up + storey).every(
          (above) => !isBuilt(town, id, above),
        );

        if (
          from !== null &&
          to !== null &&
          isClear &&
          // Over a roof there's no seeing it, and under one there's an arch.
          !isBuilt(town, id, storey - 1) &&
          ends.every((plot) => isBuilt(town, plot, storey))
        ) {
          return [{ over: id, side, storey, between: [from, to] as const }];
        }
      }
    }

    return [];
  });
};

/** How far down the middle of a string sags. */
const sag = 0.24;

/** A paper lantern hanging from a string, in its cap and foot. */
const lantern = (
  sheets: Sheets,
  stand: Stand,
  high: number,
  [cap, light]: readonly [string, string],
): void => {
  const part = (size: number, up: readonly [number, number], colour: string, isGlass = false) =>
    box(sheets, stand, {
      along: [-size, size],
      up: [high - up[1], high - up[0]],
      out: [-size, size],
      colour,
      stuff: isGlass ? "glass" : "plain",
    });

  part(0.006, [0, 0.05], cap);
  part(0.035, [0.05, 0.068], cap);
  part(0.052, [0.068, 0.17], light, true);
  part(0.035, [0.17, 0.186], cap);
};

/** Strings the flags or the lanterns up. */
export const hangBunting = (sheets: Sheets, grid: TownGrid, bunting: Bunting): void => {
  const { over, side, storey } = bunting;
  const tie = (at: Side): Vec2 => {
    const middle = lerp(...sideEnds(grid, over, at), 0.5);
    const out = outOf(grid, over, at);

    return { x: middle.x - out.x * townSize.wall, z: middle.z - out.z * townSize.wall };
  };
  const [from, to] = [tie(side), tie(oppositeSide(side))];
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  const along = { x: (to.x - from.x) / length, z: (to.z - from.z) / length };
  const stand: Stand = { at: from, along, out: { x: along.z, z: -along.x } };
  const high = footOf(storey) + 0.98;
  const flags = Math.max(4, Math.round(length / 0.2));
  const { flags: cloths, iron, lamplight } = townColours;
  const isLit = chanceOf(`lanterns ${over}`) < townHabits.lanterns;
  const stringAt = (share: number): Vec3 =>
    placeOn(stand, share * length, high - 4 * sag * share * (1 - share), 0);
  const bothSides = (corners: readonly Vec3[], colour: string) => {
    for (const way of [1, -1]) {
      sheets.face("plain", {
        corners: corners.map(([x, y, z]): Vec3 => [
          x + stand.out.x * 0.003 * way,
          y,
          z + stand.out.z * 0.003 * way,
        ]),
        facing: [stand.out.x * way, 0, stand.out.z * way],
        colour,
      });
    }
  };

  sheets.on({ plot: bunting.between[0], storey }, from, high);
  sheets.under(footOf(storey) + 0.5);

  for (let flag = 0; flag < flags; flag += 1) {
    const [a, b] = [stringAt(flag / flags), stringAt((flag + 1) / flags)];
    const middle = stringAt((flag + 0.5) / flags);

    bothSides([a, b, [b[0], b[1] - 0.014, b[2]], [a[0], a[1] - 0.014, a[2]]], townColours.trim);

    if (isLit) {
      if (flag % 2 === 0) {
        lantern(sheets, { ...stand, at: { x: middle[0], z: middle[2] } }, middle[1], [
          iron,
          lamplight,
        ]);
      }

      continue;
    }

    bothSides(
      [
        [a[0] + (b[0] - a[0]) * 0.12, a[1] - 0.012, a[2] + (b[2] - a[2]) * 0.12],
        [a[0] + (b[0] - a[0]) * 0.88, b[1] - 0.012, a[2] + (b[2] - a[2]) * 0.88],
        [middle[0], middle[1] - 0.17, middle[2]],
      ],
      cloths[(flag + over) % cloths.length],
    );
  }
};
