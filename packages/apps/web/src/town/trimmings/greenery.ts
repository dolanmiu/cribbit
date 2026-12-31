import {
  areasAt,
  chanceOf,
  distance,
  isBuilt,
  isLand,
  isPaved,
  lerp,
  openMeadow,
  type Town,
  type TownGrid,
  type Vec2,
} from "@punktown/crib/ground";

import { mixed, townColours } from "../look/paints";
import { ball, blob, box, type Stand } from "../sheet/shapes";
import type { Sheets, Stuff } from "../sheet/sheet";
import { townSize } from "../size";
import { plantsByWalls } from "./planting";

/** Something small that turns up on the ground by itself, and that critters step round or over. */
export type Trimming = {
  readonly kind: "lamp" | "bush" | "flowers" | "spires" | "pot";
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

const standAt = (at: Vec2): Stand => ({ at, along: { x: 1, z: 0 }, out: { x: 0, z: 1 } });

const lamp = (sheets: Sheets, at: Vec2): void => {
  const stand = standAt(at);
  const about = (size: number): [number, number] => [-size, size];
  const post = (size: number, up: [number, number], colour: string, stuff: Stuff = "plain") =>
    box(sheets, stand, { along: about(size), up, out: about(size), colour, stuff });

  post(0.06, [townSize.sunk, 0.1], townColours.iron);
  post(0.022, [0.1, 1.12], townColours.iron);
  post(0.072, [1.12, 1.145], townColours.iron);
  post(0.056, [1.145, 1.31], townColours.lamplight, "glass");
  post(0.082, [1.31, 1.335], townColours.iron);
  post(0.036, [1.335, 1.375], townColours.iron);
};

/** A leafy heap: one ball in the middle with smaller ones round it, in two shades of whatever colour it's turned. */
const leafy = (sheets: Sheets, { x, z }: Vec2, foot: number, size: number): void => {
  const { leaves, trim } = townColours;
  const chance = (what: string) => chanceOf(`${what} ${x.toFixed(2)} ${z.toFixed(2)}`);
  // Most are green, and a few have turned.
  const colour = leaves[Math.floor(chance("leaf") ** 1.5 * leaves.length)];
  const light = mixed(colour, trim, 0.16);
  const round = 5;

  ball(sheets, [x, foot + size * 0.78, z], size, light);

  for (let index = 0; index < round; index += 1) {
    const turn = ((index + chance("turn")) / round) * Math.PI * 2;
    const [out, own] = [size * 0.72, size * (0.52 + chance(`ball ${index}`) * 0.24)];

    ball(
      sheets,
      [x + Math.cos(turn) * out, foot + own * 0.7, z + Math.sin(turn) * out],
      own,
      index % 2 === 0 ? colour : light,
    );
  }
};

const bush = (sheets: Sheets, at: Vec2): void => {
  leafy(sheets, at, 0, 0.17 + chanceOf(`bush ${at.x.toFixed(2)}`) * 0.07);
};

const pot = (sheets: Sheets, at: Vec2): void => {
  const about = (size: number): [number, number] => [-size, size];

  box(sheets, standAt(at), {
    along: about(0.1),
    up: [0, 0.17],
    out: about(0.1),
    colour: townColours.chimney,
  });
  leafy(sheets, at, 0.14, 0.12);
};

/** Tall flowers, a stack of blooms up each stem. */
const spires = (sheets: Sheets, { x, z }: Vec2): void => {
  const { blooms, leaf } = townColours;
  const colour = blooms[3 + Math.floor(chanceOf(`spires ${x.toFixed(2)}`) * 2)];

  for (let stem = 0; stem < 4; stem += 1) {
    const turn = (stem / 4) * Math.PI * 2 + x;
    const at = [x + Math.cos(turn) * 0.1, z + Math.sin(turn) * 0.1];
    const high = 0.34 + chanceOf(`spire ${z.toFixed(2)} ${stem}`) * 0.2;

    blob(sheets, [at[0], 0.07, at[1]], 0.08, leaf);

    for (let bloom = 0; bloom < 4; bloom += 1) {
      blob(sheets, [at[0], high * (0.42 + bloom * 0.19), at[1]], 0.052 - bloom * 0.009, colour);
    }
  }
};

const flowers = (sheets: Sheets, { x, z }: Vec2): void => {
  const { blooms, leaf } = townColours;

  for (let stem = 0; stem < 5; stem += 1) {
    const turn = chanceOf(`turn ${x} ${stem}`) * Math.PI * 2;
    const out = 0.06 + chanceOf(`out ${z} ${stem}`) * 0.13;
    const at = [x + Math.cos(turn) * out, z + Math.sin(turn) * out];
    const high = 0.13 + chanceOf(`high ${x} ${stem}`) * 0.1;

    blob(sheets, [at[0], 0.05, at[1]], 0.06, leaf);
    blob(
      sheets,
      [at[0], high, at[1]],
      0.05,
      blooms[Math.floor(chanceOf(`bloom ${x} ${z} ${stem}`) * blooms.length)],
    );
  }
};

const planting = { lamp, bush, flowers, spires, pot } as const;

export const plantTrimming = (sheets: Sheets, { kind, at }: Trimming): void => {
  planting[kind](sheets, at);
};
