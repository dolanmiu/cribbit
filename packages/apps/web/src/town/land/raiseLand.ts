import { isLand, type PlotId, type Town, type TownGrid, type Vec2 } from "@punktown/crib/ground";

import { sceneLevels } from "../../sceneLevels";
import { townColours } from "../look/paints";
import type { Sheets, Stuff, Uv, Vec3 } from "../sheet/sheet";
import { townSize } from "../size";
import { flat } from "../walls/raiseWalls";
import { landOutline, movedOut, type Shoreline, shorelinesOf } from "./shoreline";

/** What land counts as in its plot: the storey under the ground floor. */
export const landStorey = -1;

/** One course of the sea wall: how far up it runs, and how far out it stands. */
type Course = {
  readonly up: readonly [number, number];
  readonly out: number;
  readonly colour: string;
  readonly stuff: Stuff;
};

/** The sea wall from the seabed up: a footing at the waterline, the wall, a band of red brick, and the edge of the walk. */
const courses: readonly Course[] = [
  { up: [townSize.seabed, -0.86], out: 0.1, colour: townColours.quayFoot, stuff: "stone" },
  { up: [-0.86, -0.26], out: 0, colour: townColours.quay, stuff: "stone" },
  { up: [-0.26, -0.14], out: 0.03, colour: townColours.quayBand, stuff: "brick" },
  { up: [-0.14, sceneLevels.quay], out: 0.07, colour: townColours.quayWalk, stuff: "plain" },
];

/** How far on to the land the paved walk along the water's edge comes. */
const walk = -0.24;

const seaWall = (sheets: Sheets, shoreline: Shoreline, stand: (plot: PlotId) => void): void => {
  const lines = courses.map(({ out }) => movedOut(shoreline, out));
  const walked = movedOut(shoreline, walk);
  let run = 0;

  for (const [index, { plot, at }] of shoreline.entries()) {
    const next = (index + 1) % shoreline.length;
    const to = shoreline[next].at;
    const ends: Uv = [run, run + Math.hypot(to.x - at.x, to.z - at.z)];
    const facing: Vec3 = [to.z - at.z, 0, at.x - to.x];

    [, run] = ends;
    stand(plot);

    for (const [course, { up, colour, stuff, out }] of courses.entries()) {
      const [from, on] = [lines[course][index], lines[course][next]];
      const corner = ({ x, z }: Vec2, y: number): Vec3 => [x, y, z];

      sheets.face(stuff, {
        corners: [corner(from, up[0]), corner(on, up[0]), corner(on, up[1]), corner(from, up[1])],
        facing,
        colour,
        uvs: [
          [ends[0], up[0]],
          [ends[1], up[0]],
          [ends[1], up[1]],
          [ends[0], up[1]],
        ],
      });

      const above = course + 1 < courses.length ? lines[course + 1] : null;

      // The ledge where a course stands out past the one over it.
      if (above !== null && out > courses[course + 1].out) {
        flat(sheets, [from, on, above[next], above[index]], up[1], colour);
      }
    }

    const edge = lines[courses.length - 1];
    const top = courses[courses.length - 1].up[1];

    flat(
      sheets,
      [edge[index], edge[next], walked[next], walked[index]],
      top,
      townColours.quayWalk,
      1,
      "paving",
    );
  }
};

/** Raises the land out of the sea: grass over all of it, and a paved walk along a stone wall all round. */
export const raiseLand = (sheets: Sheets, grid: TownGrid, town: Town): void => {
  const stand = (plot: PlotId) =>
    sheets.on({ plot, storey: landStorey }, grid.plots[plot].middle, townSize.seabed);

  for (const { id } of grid.plots) {
    if (isLand(town, id)) {
      stand(id);
      flat(sheets, landOutline(grid, town, id), 0, townColours.grass, 1, "grass");
    }
  }

  for (const shoreline of shorelinesOf(grid, town)) {
    seaWall(sheets, shoreline, stand);
  }
};
