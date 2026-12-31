import {
  type Block,
  drumOf,
  type HomePlan,
  isBuilt,
  isLand,
  isPaved,
  lerp,
  lookAt,
  meadowGrid,
  mostStoreys,
  type Path,
  plotAt,
  type PlotId,
  type Side,
  type WallId,
} from "@punktown/crib/ground";

import { landStorey } from "../../town/land/raiseLand";
import { footOf, townSize } from "../../town/size";
import { alongRay, downTo, enterPrism, type Prism, type Ray } from "./prism";

/**
 * What the pointer is on. Land and sea are only another storey down, so
 * pointing at the top of anything means the storey over it, and at a side
 * means the same storey next door.
 */
export type Target =
  | { readonly kind: "sea"; readonly plot: PlotId }
  /** Land, or a pier: `side` says which side of it is pointed at, or `null` for its top. */
  | {
      readonly kind: "ground";
      readonly plot: PlotId;
      readonly side: Side | null;
      readonly paved: boolean;
    }
  | { readonly kind: "block"; readonly block: Block; readonly side: Side | null }
  /** A wall drawn by hand, from before building was by the block. */
  | { readonly kind: "wall"; readonly wall: WallId };

export type Pick = {
  readonly target: Target;
  /** How high up the pointer met it, which a drag from there keeps to. */
  readonly height: number;
  /** How far along the line of sight that is. */
  readonly away: number;
};

/** The height of a hand-drawn wall, and how thick a target it is. */
const drawnWall = { high: 1.9, wide: 0.4 } as const;

/** How much of a roof there is to point at, in steps up it: how high each goes, and how far in from the walls. */
const roofs = {
  pitched: [{ high: 0.5, inset: 0.3 }],
  pointed: [
    { high: 0.95, inset: 0.45 },
    { high: 1.5, inset: 0.75 },
  ],
} as const;

/** How many sides a round tower has, to the pointer. */
const roundSides = 12;

const outlineOf = (plot: PlotId): Path =>
  meadowGrid.plots[plot].corners.map((corner) => meadowGrid.points[corner]);

const drawnIn = (outline: Path, plot: PlotId, by: number): Path =>
  outline.map((corner) => lerp(corner, meadowGrid.plots[plot].middle, by));

/** What there is to point at in one place, and what being pointed at means. */
type Thing = { readonly prism: Prism; readonly targetOn: (side: Side | null) => Target };

const groundOf = ({ town }: HomePlan, plot: PlotId): Thing[] => {
  const paved = isPaved(town, plot);
  const targetOn = (side: Side | null): Target => ({ kind: "ground", plot, side, paved });

  if (isLand(town, plot)) {
    return [{ prism: { outline: outlineOf(plot), low: townSize.seabed, high: 0 }, targetOn }];
  }

  return paved ? [{ prism: { outline: outlineOf(plot), low: -0.12, high: 0 }, targetOn }] : [];
};

const always = () => true;

const blocksOf = (
  { town }: HomePlan,
  plot: PlotId,
  isThere: (block: Block) => boolean = always,
): Thing[] => {
  return Array.from({ length: mostStoreys }, (_, storey) => storey).flatMap((storey): Thing[] => {
    const look = lookAt(town, plot, storey);

    if (look === null || !isThere({ plot, storey })) {
      return [];
    }

    const { at, radius } = drumOf(meadowGrid, town, plot, storey);
    const outline = look.round
      ? Array.from({ length: roundSides }, (_, step) => {
          const turn = (step / roundSides) * Math.PI * 2;

          return { x: at.x + Math.cos(turn) * radius, z: at.z + Math.sin(turn) * radius };
        })
      : outlineOf(plot);
    const [low, high] = [footOf(storey), footOf(storey + 1)];
    const target = (side: Side | null): Target => ({
      kind: "block",
      block: { plot, storey },
      side,
    });
    const roof = look.round ? roofs.pointed : roofs.pitched;

    return [
      { prism: { outline, low, high }, targetOn: target },
      ...(isBuilt(town, plot, storey + 1) || look.battlements
        ? []
        : roof.map((step) => ({
            prism: {
              outline: drawnIn(outline, plot, step.inset),
              low: high,
              high: high + step.high,
            },
            // Anywhere on a roof is the top of what it's on.
            targetOn: () => target(null),
          }))),
    ];
  });
};

/** The shapes of everything that's built, to see past, but for the houses `isOpen` says are opened up. */
export const builtShapes = (home: HomePlan, isOpen: (plot: PlotId) => boolean): Prism[] => {
  return meadowGrid.plots
    .filter(({ id }) => !isOpen(id))
    .flatMap(({ id }) => blocksOf(home, id).map(({ prism }) => prism));
};

const drawnWalls = ({ drawn }: HomePlan): Thing[] => {
  return Object.values(drawn.walls).flatMap(({ id, path }) =>
    path.slice(1).map((to, index): Thing => {
      const from = path[index];
      const length = Math.hypot(to.x - from.x, to.z - from.z) || 1;
      const aside = {
        x: ((to.z - from.z) / length) * (drawnWall.wide / 2),
        z: ((from.x - to.x) / length) * (drawnWall.wide / 2),
      };

      return {
        prism: {
          outline: [
            { x: from.x + aside.x, z: from.z + aside.z },
            { x: to.x + aside.x, z: to.z + aside.z },
            { x: to.x - aside.x, z: to.z - aside.z },
            { x: from.x - aside.x, z: from.z - aside.z },
          ],
          low: 0,
          high: drawnWall.high,
        },
        targetOn: () => ({ kind: "wall", wall: id }),
      };
    }),
  );
};

/** Which side of a plot a place on the wall of a round tower faces. */
const sideFacing = (plot: PlotId, x: number, z: number): Side => {
  const { middle, corners } = meadowGrid.plots[plot];
  const turnOf = (at: { readonly x: number; readonly z: number }) =>
    Math.atan2(at.z - middle.z, at.x - middle.x);
  const turn = turnOf({ x, z });
  const past = (from: number, to: number) => (to - from + Math.PI * 4) % (Math.PI * 2);
  const turns = corners.map((corner) => turnOf(meadowGrid.points[corner]));

  return Math.max(
    0,
    turns.findIndex((from, side) => past(from, turn) < past(from, turns[(side + 1) % 4])),
  ) as Side;
};

/**
 * Finds what's under the pointer, the nearest first, by following the line of
 * sight through what's built. It goes by the plan and not by what's drawn, so
 * a flower box or a flag in the way never changes what a click means. It sees
 * past every block that isn't `isThere`.
 */
export const pickTarget = (
  home: HomePlan,
  ray: Ray,
  isThere: (block: Block) => boolean = always,
): Pick | null => {
  let nearest = Infinity;
  let found: Pick | null = null;
  const things = [
    ...meadowGrid.plots.flatMap(({ id }) => [
      ...groundOf(home, id),
      ...blocksOf(home, id, isThere),
    ]),
    ...drawnWalls(home),
  ];

  for (const { prism, targetOn } of things) {
    const hit = enterPrism(ray, prism);

    if (hit === null || hit.away >= nearest) {
      continue;
    }

    const at = alongRay(ray, hit.away);
    const whole = targetOn(null);
    const plot =
      whole.kind === "block" ? whole.block.plot : whole.kind === "wall" ? null : whole.plot;

    nearest = hit.away;
    found = {
      target:
        typeof hit.face !== "number" || plot === null
          ? whole
          : targetOn(sideFacing(plot, at.x, at.z)),
      height: at.y,
      away: hit.away,
    };
  }

  if (found !== null) {
    return found;
  }

  const at = downTo(ray, townSize.sea);
  const plot = at === null ? null : plotAt(meadowGrid, at);

  return plot === null
    ? null
    : {
        target: { kind: "sea", plot: plot.id },
        height: townSize.sea,
        away: (townSize.sea - ray.from.y) / ray.way.y,
      };
};

/** Where building on what's pointed at would go: over a top, or next door to a side; `null` off the edge of the meadow. */
export const nextTo = (target: Target): Block | null => {
  if (target.kind === "wall") {
    return null;
  }

  if (target.kind === "sea") {
    return { plot: target.plot, storey: landStorey };
  }

  const { side } = target;
  const { plot, storey } =
    target.kind === "block" ? target.block : { plot: target.plot, storey: landStorey };

  if (side === null) {
    return { plot, storey: storey + 1 };
  }

  const beside = meadowGrid.plots[plot].beside[side];

  return beside === null ? null : { plot: beside, storey };
};
