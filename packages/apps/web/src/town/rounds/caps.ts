import { chanceOf, type PlotId } from "@punktown/crib/ground";

import { townHabits } from "../look/paints";

/** What a round tower has over it: a witch's hat of tiles, a tiled dome, or a dome of glass. */
export type Cap = "cone" | "dome" | "glass";

/** How a dome sits: how much wider than its wall and how much higher than it's wide, and the lantern on top. */
export const domed = {
  over: 0.05,
  tall: 1.02,
  /** Where the dome stops and its lantern stands, as an angle up from its foot. */
  opens: 1.37,
  lantern: 0.17,
  cap: 0.2,
} as const;

/** How high a cone is on a tower so wide. */
export const coneHigh = (radius: number): number => 1.75 * (0.55 + radius * 0.6);

/** What the tower on a plot has over it. */
export const capOver = (plot: PlotId): Cap =>
  chanceOf(`dome ${plot}`) > townHabits.domes
    ? "cone"
    : chanceOf(`glass ${plot}`) < townHabits.glassDomes
      ? "glass"
      : "dome";

/** How far over the top of a tower's wall the point of its cap is. */
export const topOf = (cap: Cap, radius: number): number =>
  cap === "cone"
    ? coneHigh(radius)
    : (radius + domed.over) * domed.tall * Math.sin(domed.opens) + domed.lantern + domed.cap;
