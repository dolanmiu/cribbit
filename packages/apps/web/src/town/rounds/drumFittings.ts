import { type Block, type Drum, drumFront, lookAt, type Side } from "@punktown/crib/ground";
import type { Paint } from "@punktown/models";

import { townColours } from "../look/paints";
import { box, type Span, type Stand } from "../sheet/shapes";
import type { Sheets } from "../sheet/sheet";
import { footOf, townSize } from "../size";
import { type Fitting, fittingSizes } from "../walls/facades";
import { hangBanner } from "../walls/openings/banner";
import { fillOpening } from "../walls/openings/fillOpening";
import { pane, pointedHead } from "../walls/openings/frames";
import type { Site } from "../walls/raiseWalls";
import { standOnDrum } from "./ring";

const { frame, wall } = townSize;

/** How high over the floor the wall carries on over a door. */
export const aboveDoor = 1;

/** How far either side of a door a round wall stops, as an angle: behind the middle of the door's frame. */
export const doorCase = (radius: number): number => {
  return Math.asin((fittingSizes.door.width / 2 + frame * 0.6) / radius);
};

/** How far a window's frame reaches back into a round wall, and stands out from it. */
const windowCase: Span = [-0.05, 0.035];

/** A tall window in a round wall, whose frame is flat and deep enough to come out of the curve all the way round. */
const roundWindow = (sheets: Sheets, stand: Stand, { kind, along, up }: Fitting): void => {
  const [a, b] = along;
  const [low, high] = up;
  const bar = (across: Span, tall: Span, out = windowCase) =>
    box(sheets, stand, {
      along: across,
      up: tall,
      out,
      colour: townColours.trim,
      without: ["back"],
    });

  pane(sheets, stand, along, up, kind === "slit" ? 0.004 : 0.012);

  if (kind === "slit") {
    return;
  }

  bar([a - frame, a], [low, high]);
  bar([b, b + frame], [low, high]);
  bar([a - frame, b + frame], [high, high + frame]);
  bar([a - frame - 0.02, b + frame + 0.02], [low - frame, low], [windowCase[0], 0.075]);
  bar([(a + b) / 2 - 0.012, (a + b) / 2 + 0.012], up, [0, 0.024]);
  pointedHead(sheets, stand, along, high, 0.24, [0.028]);
};

/** The sides of a doorway through a round wall, right through it, which its frame stands against. */
const doorCheeks = (sheets: Sheets, stand: Stand, [a, b]: Span, [low, high]: Span): void => {
  const out: Span = [-0.1, wall + 0.01];

  for (const along of [
    [a - frame, a],
    [b, b + frame],
  ] as const) {
    box(sheets, stand, { along, up: [low, high], out, colour: townColours.trim });
  }

  box(sheets, stand, {
    along: [a - frame, b + frame],
    up: [high, high + frame],
    out,
    colour: townColours.trim,
  });
};

/** Puts what's in a drum's wall over one side of its plot in place, square on to the front of the curve. */
export const fitOnDrum = (
  sheets: Sheets,
  { grid, town, fittings }: Site,
  drum: Drum,
  { plot, storey }: Block,
  side: Side,
): void => {
  const paint: Paint | undefined = lookAt(town, plot, storey)?.paint;
  const base = footOf(storey);
  const turn = drumFront(grid, plot, side);

  if (paint === undefined) {
    return;
  }

  for (const fitting of fittings(storey, plot, side)) {
    const half = (fitting.along[1] - fitting.along[0]) / 2;
    const along: Span = [-half, half];
    const up: Span = [fitting.up[0] + base, fitting.up[1] + base];
    const onWall = standOnDrum(drum, turn);

    if (fitting.kind === "door" || fitting.kind === "gate") {
      // Its frame is made for a wall this much thicker than its line, so it's let in by that much.
      const letIn = standOnDrum({ ...drum, radius: drum.radius - wall + 0.02 }, turn);

      doorCheeks(sheets, letIn, along, up);
      fillOpening(sheets, letIn, { ...fitting, along }, { base, paint, behind: wall });
    } else if (fitting.kind === "banner") {
      hangBanner(sheets, onWall, { along }, up, paint);
    } else {
      roundWindow(sheets, onWall, { ...fitting, along, up });
    }
  }
};
