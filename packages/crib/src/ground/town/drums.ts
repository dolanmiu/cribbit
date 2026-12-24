import type { Path } from "../geometry/polyline";
import { distance, lerp, type Vec2 } from "../geometry/vec2";
import { type PlotId, type Side, sideEnds, sides, type TownGrid } from "./grid/townGrid";
import { lookAt, type Town } from "./town";

/** A storey of a round tower: a circle about the middle of its plot. */
export type Drum = { readonly at: Vec2; readonly radius: number };

/** How far a drum bulges over its plot's sides, so one against a wall is built into it. */
const bulge = 0.07;

/** How much narrower a drum is that stands on one of another look, which leaves a ledge round it. */
const stepIn = 0.76;

/** How many straight pieces each half of a drum's side is walled in. */
const pieces = 2;

/**
 * The drum of the round block on `plot` at `storey`. One on top of another of
 * the same look carries straight on up; on one of a different look it steps
 * in, so the one below keeps its own battlements or skirt of roof.
 */
export const drumOf = (grid: TownGrid, town: Town, plot: PlotId, storey: number): Drum => {
  const { middle } = grid.plots[plot];
  const reach =
    sides.reduce<number>((sum, side) => {
      const [from, to] = sideEnds(grid, plot, side);
      const across = (to.x - from.x) * (middle.z - from.z) - (to.z - from.z) * (middle.x - from.x);

      return sum + across / distance(from, to);
    }, 0) / 4;
  const stepsIn = Array.from({ length: storey }, (_, below) => below).filter((below) => {
    const [own, above] = [lookAt(town, plot, below), lookAt(town, plot, below + 1)];

    return own?.round === true && above?.round === true && own !== above;
  }).length;

  return { at: middle, radius: (reach + bulge) * stepIn ** stepsIn };
};

/** The way from a plot's middle towards `to`, as an angle in x–z. */
const angleTo = ({ x, z }: Vec2, to: Vec2): number => Math.atan2(to.z - z, to.x - x);

/** Where a drum's wall is straight out from its middle towards the middle of one of its plot's sides. */
export const drumFront = (grid: TownGrid, plot: PlotId, side: Side): number => {
  return angleTo(grid.plots[plot].middle, lerp(...sideEnds(grid, plot, side), 0.5));
};

/** The turn from one angle on to the next, anticlockwise. */
const onTo = (from: number, to: number): number => {
  const turn = to - from;

  return turn < 0 ? turn + Math.PI * 2 : turn;
};

/**
 * The part of a drum's wall that's over one side of its plot, corner to
 * corner, with the place straight out over that side halfway along its points.
 */
export const drumArc = (grid: TownGrid, plot: PlotId, side: Side, { at, radius }: Drum): Path => {
  const [from, to] = sideEnds(grid, plot, side).map((end) => angleTo(at, end));
  const front = drumFront(grid, plot, side);
  const place = (angle: number): Vec2 => ({
    x: at.x + Math.cos(angle) * radius,
    z: at.z + Math.sin(angle) * radius,
  });

  return Array.from({ length: pieces * 2 + 1 }, (_, step) =>
    place(
      step <= pieces
        ? from + (onTo(from, front) * step) / pieces
        : front + (onTo(front, to) * (step - pieces)) / pieces,
    ),
  );
};
