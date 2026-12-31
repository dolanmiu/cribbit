import {
  areasAt,
  chanceOf,
  distance,
  isBuilt,
  isLand,
  isPaved,
  lerp,
  normalise,
  openMeadow,
  type Town,
  type TownGrid,
  type Vec2,
} from "@punktown/crib/ground";

import { sunStands } from "../../sunStands";
import { townColours } from "../look/paints";
import { raisePanel } from "../roofs/solarPanels";
import { ring } from "../rounds/ring";
import { box } from "../sheet/shapes";
import type { Sheets, Stuff } from "../sheet/sheet";
import { townSize } from "../size";
import { plantsByWalls } from "./planting";
import { bush, flowers, leafy, pot, spires, standAt } from "./plants";

/** Something small that turns up on the ground by itself, and that critters step round or over. */
export type Trimming = {
  readonly kind: "lamp" | "barrel" | "bush" | "flowers" | "spires" | "pot";
  readonly at: Vec2;
};

/** The biggest a yard shut in by houses can be and still be somebody's garden. */
const biggestGarden = 10;

/** How far apart the lamps along a path are, at least. */
const lampsApart = 2.7;

/** Yards houses have closed in round are planted, up against the walls and out of the way. */
const gardensIn = (grid: TownGrid, town: Town): Trimming[] => {
  const areas = areasAt(grid, town);
  const meadow = openMeadow(areas);

  return areas
    .filter(
      (area) => area.look === null && area.id !== meadow?.id && area.plots.length <= biggestGarden,
    )
    .flatMap(({ plots }) => plots)
    .filter((plot) => isLand(town, plot) && !isPaved(town, plot))
    .flatMap((plot) => {
      const { corners, middle } = grid.plots[plot];

      return corners.flatMap((corner): Trimming[] => {
        const chance = chanceOf(`garden ${plot} ${corner}`);

        return chance > 0.8
          ? []
          : [
              {
                kind: chance < 0.36 ? "bush" : "flowers",
                at: lerp(grid.points[corner], middle, 0.3),
              },
            ];
      });
    });
};

/** Paths are lit: a lamp on the grass beside one, every so often. */
const lampsAlong = (grid: TownGrid, town: Town): Trimming[] => {
  const isBuiltAt = (corner: number) =>
    grid.plots.some(({ id, corners }) => corners.includes(corner) && isBuilt(town, id, 0));
  const lamps: Trimming[] = [];

  for (const { id, corners, beside, middle } of grid.plots) {
    if (!isPaved(town, id) || isBuilt(town, id, 0)) {
      continue;
    }

    const verge = beside.findIndex(
      (next, side) =>
        next !== null && !isPaved(town, next) && isLand(town, next) && !isBuiltAt(corners[side]),
    );

    if (verge === -1) {
      continue;
    }

    const next = beside[verge];
    const at = lerp(grid.points[corners[verge]], grid.plots[next ?? id].middle, 0.14);

    if (
      !isBuilt(town, id, 1) &&
      lamps.every((lamp) => distance(lamp.at, at) >= lampsApart) &&
      distance(at, middle) > 0.4
    ) {
      lamps.push({ kind: "lamp", at });
    }
  }

  return lamps;
};

/** Everything that turns up on the ground round what's been built, clear of its doors. */
export const trimmingsIn = (grid: TownGrid, town: Town, doors: ReadonlySet<string>): Trimming[] => {
  return [...gardensIn(grid, town), ...plantsByWalls(grid, town, doors), ...lampsAlong(grid, town)];
};

/** Lamps run on the sun they've had all day: a lantern on a post, under a panel tilted to face it. */
const lamp = (sheets: Sheets, at: Vec2): void => {
  const stand = standAt(at);
  const about = (size: number): [number, number] => [-size, size];
  const post = (size: number, up: [number, number], colour: string, stuff: Stuff = "plain") =>
    box(sheets, stand, { along: about(size), up, out: about(size), colour, stuff });
  const { iron, copper, lamplight, panels } = townColours;
  const [x, , z] = sunStands;
  const sun = normalise({ x, z });
  const [wide, deep, tilt] = [0.24, 0.17, 0.11];

  post(0.06, [townSize.sunk, 0.1], iron);
  post(0.022, [0.1, 1.12], iron);
  post(0.072, [1.12, 1.145], copper);
  post(0.056, [1.145, 1.29], lamplight, "glass");
  post(0.076, [1.29, 1.315], copper);
  post(0.018, [1.315, 1.41], iron);
  raisePanel(
    sheets,
    [
      at.x + (sun.x * deep + sun.z * wide) / 2,
      1.4 - tilt / 2,
      at.z + (sun.z * deep - sun.x * wide) / 2,
    ],
    [-sun.z * wide, 0, sun.x * wide],
    [-sun.x * deep, tilt, -sun.z * deep],
    panels[0],
  );
};

/** A copper butt for the rain off the roof, with something growing in the top of it. */
const barrel = (sheets: Sheets, at: Vec2): void => {
  const { copper, iron, gold } = townColours;
  const drum = { at, radius: 0.13 };
  const band = (from: readonly [number, number], to: readonly [number, number], colour: string) =>
    ring(sheets, drum, {
      from: { y: from[0], radius: from[1] },
      to: { y: to[0], radius: to[1] },
      stuff: "plain",
      colour,
    });

  band([townSize.sunk, 0.115], [0.19, 0.138], copper);
  band([0.19, 0.138], [0.4, 0.12], copper);
  for (const hoop of [0.07, 0.3]) {
    band([hoop, 0.142], [hoop + 0.03, 0.142], iron);
  }
  band([0.4, 0.128], [0.43, 0.128], gold);
  leafy(sheets, at, 0.38, 0.1);
};

const planting = { lamp, barrel, bush, flowers, spires, pot } as const;

export const plantTrimming = (sheets: Sheets, { kind, at }: Trimming): void => {
  planting[kind](sheets, at);
};
