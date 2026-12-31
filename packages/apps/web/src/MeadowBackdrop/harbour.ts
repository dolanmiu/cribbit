import {
  blockId,
  distance,
  emptyPlan,
  type HomePlan,
  meadowGrid,
  plotAt,
  type PlotId,
  type Vec2,
} from "@punktown/crib/ground";
import type { StoredBlock } from "@punktown/models";

const p = (x: number, z: number): Vec2 => ({ x, z });

/** The islands, as rounds of land that run into each other. */
const islands: readonly { readonly at: Vec2; readonly reach: number }[] = [
  { at: p(-3, -1), reach: 5.4 },
  { at: p(3.5, -3.5), reach: 4 },
  { at: p(9, 4.5), reach: 2.9 },
  { at: p(-9.5, 5.5), reach: 2.4 },
];

/** Where the paths and the bridges between the islands run. */
const ways: readonly (readonly [Vec2, Vec2])[] = [
  [p(-7, 0.6), p(4.8, 0.2)],
  [p(4.8, 0.2), p(8.6, 4)],
  [p(-6.8, 1.6), p(-9.4, 5)],
  [p(-1.4, 0.4), p(-1, 7.6)],
];

/** What stands where, from the ground up. */
const buildings: readonly (readonly [Vec2, readonly StoredBlock[]])[] = [
  [p(-3.4, -3.8), ["castle stone", "castle stone", "castle stone"]],
  [p(-4.9, -3.6), ["castle stone", "castle stone"]],
  [p(-2, -4), ["castle stone", "castle stone"]],
  [p(-6.4, -3.4), ["tower blush", "tower blush", "tower blush", "tower blush"]],
  [p(-0.6, -4.2), ["keep stone", "keep stone", "keep stone"]],
  [p(1.6, -4.4), ["house teal", "house teal"]],
  [p(3, -4.6), ["house teal", "house teal", "house teal"]],
  [p(4.6, -4.4), ["house apricot", "house apricot"]],
  [p(6, -3.8), ["house poppy", "house poppy", "house poppy"]],
  [p(7.6, -3.6), ["house poppy", "house poppy"]],
  [p(-6.2, -1.4), ["house sunflower", "house sunflower"]],
  [p(-6.4, 2.6), ["house mint", "house mint"]],
  [p(-4.8, 2.8), ["house mint"]],
  [p(8.4, 5.8), ["tower teal", "tower teal", "tower teal"]],
  [p(10, 5), ["house cream", "house cream"]],
  [p(10.4, 3.6), ["house cream"]],
  [p(-10, 6.4), ["keep berry", "keep berry"]],
];

/** How far apart the places looked at along a way are. */
const stride = 0.4;

const plotNear = (at: Vec2): PlotId[] => {
  const plot = plotAt(meadowGrid, at);

  return plot === null ? [] : [plot.id];
};

const alongWay = ([from, to]: readonly [Vec2, Vec2]): PlotId[] => {
  const steps = Math.ceil(distance(from, to) / stride);

  return Array.from({ length: steps + 1 }, (_, step) => ({
    x: from.x + ((to.x - from.x) * step) / steps,
    z: from.z + ((to.z - from.z) * step) / steps,
  })).flatMap(plotNear);
};

const marked = (plots: readonly PlotId[]) =>
  Object.fromEntries(plots.map((plot) => [plot, true as const]));

const standing = new Map(
  buildings.flatMap(([at, looks]) => plotNear(at).map((plot) => [plot, looks] as const)),
);

/**
 * A harbour town to look out over before there's a crib to show, built from
 * the same blocks as anyone's, so it's what theirs could come to look like.
 */
export const harbour: HomePlan = {
  town: {
    land: marked(
      meadowGrid.plots
        .filter(({ middle }) => islands.some(({ at, reach }) => distance(middle, at) < reach))
        .map(({ id }) => id),
    ),
    blocks: Object.fromEntries(
      [...standing].flatMap(([plot, looks]) =>
        looks.map((look, storey) => [blockId(plot, storey), look]),
      ),
    ),
    paths: marked(ways.flatMap(alongWay).filter((plot) => !standing.has(plot))),
  },
  drawn: emptyPlan,
};
