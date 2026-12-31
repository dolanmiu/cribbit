import {
  chanceOf,
  lerp,
  normalise,
  outOf,
  type PlotId,
  type Side,
  sideEnds,
  sides,
  type TownGrid,
  type Vec2,
} from "@punktown/crib/ground";

import { sunStands } from "../../sunStands";
import { townColours, townHabits } from "../look/paints";
import type { Sheets, Uv, Vec3 } from "../sheet/sheet";
import { footOf, townSize } from "../size";
import { chimneyPlot, stackCorner } from "./chimneys";
import { dormerOver } from "./dormers";
import { speaksFor } from "./roofCover";
import type { RoofPatch, RoofPlot } from "./roofLattice";

/** How far off its slope a panel is held, how thick it is, and how wide its frame. */
const panel = { lift: 0.035, thick: 0.035, frame: 0.022, wide: 0.42, apart: 0.035 } as const;

/** How far up a slope panels go: nearly to a ridge, or not so far where the slope narrows to a point. */
const reach = { from: 0.14, ridge: 0.84, hip: 0.55 } as const;

const plus = (a: Vec3, b: Vec3, by = 1): Vec3 => [
  a[0] + b[0] * by,
  a[1] + b[1] * by,
  a[2] + b[2] * by,
];
const sized = (a: Vec3): number => Math.hypot(...a);

/** Square on to a flat piece that goes `across` and `up`, on the side that looks at the sky. */
const skyward = (across: Vec3, up: Vec3): Vec3 => {
  const cross: Vec3 = [
    across[1] * up[2] - across[2] * up[1],
    across[2] * up[0] - across[0] * up[2],
    across[0] * up[1] - across[1] * up[0],
  ];
  const size = sized(cross) * Math.sign(cross[1] || 1);

  return [cross[0] / size, cross[1] / size, cross[2] / size];
};

/** A framed panel lying at any slope, from one of its corners `across` and `up` to the one opposite. */
export const raisePanel = (
  sheets: Sheets,
  from: Vec3,
  across: Vec3,
  up: Vec3,
  colour: string,
): void => {
  const normal = skyward(across, up);
  const [wide, long] = [sized(across), sized(up)];
  const at = (u: number, v: number, lift: number): Vec3 =>
    plus(plus(plus(from, across, u), up, v), normal, lift);
  const [low, high] = [panel.lift - panel.thick, panel.lift];
  const [u, v] = [panel.frame / wide, panel.frame / long];
  const outline = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ] as const;

  sheets.face("plain", {
    corners: outline.map(([a, b]) => at(a, b, high)),
    facing: normal,
    colour: townColours.enamel,
  });
  sheets.face("panels", {
    corners: [
      at(u, v, high + 0.006),
      at(1 - u, v, high + 0.006),
      at(1 - u, 1 - v, high + 0.006),
      at(u, 1 - v, high + 0.006),
    ],
    facing: normal,
    colour,
    uvs: outline.map(([a, b]): Uv => [a * (wide - panel.frame * 2), b * (long - panel.frame * 2)]),
  });

  outline.forEach(([a, b], index) => {
    const [c, d] = outline[(index + 1) % 4];
    const [middle, centre] = [at((a + c) / 2, (b + d) / 2, 0), at(0.5, 0.5, 0)];

    sheets.face("plain", {
      corners: [at(a, b, low), at(c, d, low), at(c, d, high), at(a, b, high)],
      facing: plus(middle, centre, -1),
      colour: townColours.enamel,
    });
  });
};

const [sunX, , sunZ] = sunStands;
const towardsSun = normalise({ x: sunX, z: sunZ });

const isSunny = (out: Vec2): boolean => out.x * towardsSun.x + out.z * towardsSun.z > 0.3;

/** The sides of a plot whose slopes have panels on them: in the sun, with nothing coming up through the roof there. */
export const panelledSides = (
  grid: TownGrid,
  patch: RoofPatch,
  roof: RoofPlot,
  plot: PlotId,
): Side[] => {
  if (
    patch.spire ||
    roof.centre <= 0 ||
    chanceOf(`panels ${patch.storey} ${speaksFor(patch)}`) > townHabits.panels
  ) {
    return [];
  }

  const stack = chimneyPlot(patch) === plot ? stackCorner(roof) : null;

  return sides.filter(
    (side) =>
      roof.edges[side] === "eave" &&
      !roof.gables[side] &&
      side !== stack &&
      (side + 1) % 4 !== stack &&
      isSunny(outOf(grid, plot, side)) &&
      dormerOver(grid, patch, roof, plot, side) === null,
  );
};

/** Lays a row of panels up each sunny slope over one plot. */
export const layPanels = (
  sheets: Sheets,
  grid: TownGrid,
  patch: RoofPatch,
  roof: RoofPlot,
  plot: PlotId,
): void => {
  const top = footOf(patch.storey + 1) + townSize.roof.lift;
  const { panels } = townColours;
  const colour = panels[Math.floor(chanceOf(`cells ${speaksFor(patch)}`) * panels.length)];

  for (const side of panelledSides(grid, patch, roof, plot)) {
    const [from, to] = sideEnds(grid, plot, side);
    const { middle } = grid.plots[plot];
    const foot = lerp(from, to, 0.5);
    const half: Vec3 = [(to.x - from.x) / 2, 0, (to.z - from.z) / 2];
    const up: Vec3 = [middle.x - foot.x, roof.centre, middle.z - foot.z];
    /** Whether the slope keeps its width all the way up at one end, rather than coming in to a point. */
    const isStraight = (beside: number) => roof.middles[beside] >= roof.centre - 0.01;
    const [near, far] = [isStraight((side + 3) % 4), isStraight((side + 1) % 4)];
    const highest = near && far ? reach.ridge : reach.hip;
    const room = (straight: boolean) => (straight ? 0.88 : 1 - highest - 0.06);
    const [start, end] = [-room(near), room(far)];
    const wide = (end - start) * sized(half);
    const many = Math.max(1, Math.round(wide / panel.wide));
    const each = (end - start) / many;
    const gap = panel.apart / sized(half);

    for (let index = 0; index < many; index += 1) {
      const u = start + each * index + gap / 2;

      raisePanel(
        sheets,
        plus(plus([foot.x, top, foot.z], half, u), up, reach.from),
        plus([0, 0, 0], half, each - gap),
        plus([0, 0, 0], up, highest - reach.from),
        colour,
      );
    }
  }
};
