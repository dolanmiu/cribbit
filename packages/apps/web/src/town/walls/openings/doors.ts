import type { Paint } from "@punktown/models";

import { paintLooks, townColours } from "../../look/paints";
import { blob, box, placeOn, type Span, type Stand, wayFrom } from "../../sheet/shapes";
import type { Sheets } from "../../sheet/sheet";
import { townSize } from "../../size";
import type { Fitting } from "../facades";
import { pane, pointedHead, surround } from "./frames";

const { wall } = townSize;

/** A little pitched roof over a door. */
const hood = (sheets: Sheets, stand: Stand, middle: number, high: number, colour: string): void => {
  const [half, out] = [0.44, wall + 0.26];
  const [eaves, ridge] = [high + 0.05, high + 0.2];
  const at = (u: number, y: number, d: number) => placeOn(stand, middle + u, y, d);

  for (const way of [1, -1]) {
    const slope = [
      at(0, ridge, wall),
      at(0, ridge, out),
      at(half * way, eaves, out),
      at(half * way, eaves, wall),
    ];

    sheets.face("plain", { corners: slope, facing: wayFrom(stand, way * 0.3, 1, 0), colour });
    sheets.face("plain", { corners: slope, facing: wayFrom(stand, -way * 0.3, -1, 0), colour });
  }

  sheets.face("plain", {
    corners: [
      at(-half + 0.05, eaves + 0.005, out - 0.015),
      at(half - 0.05, eaves + 0.005, out - 0.015),
      at(0, ridge - 0.01, out - 0.015),
    ],
    facing: wayFrom(stand, 0, 0, 1),
    colour: townColours.trim,
  });
};

/** Rungs down to the water from a door with nothing else outside it. */
const ladder = (sheets: Sheets, stand: Stand, middle: number): void => {
  const out: Span = [wall + 0.03, wall + 0.065];
  const foot = townSize.sea - 0.12;

  for (const side of [-0.15, 0.15]) {
    box(sheets, stand, {
      along: [middle + side - 0.018, middle + side + 0.018],
      up: [foot, 0.02],
      out,
      colour: townColours.piles,
    });
  }

  for (let rung = 0.1; rung < 1.05; rung += 0.17) {
    box(sheets, stand, {
      along: [middle - 0.15, middle + 0.15],
      up: [-rung - 0.03, -rung],
      out,
      colour: townColours.planks,
    });
  }
};

/** A lamp on a bracket by a door. */
const lamp = (sheets: Sheets, stand: Stand, u: number): void => {
  box(sheets, stand, {
    along: [u - 0.012, u + 0.012],
    up: [0.86, 0.885],
    out: [wall, wall + 0.13],
    colour: townColours.iron,
  });
  box(sheets, stand, {
    along: [u - 0.04, u + 0.04],
    up: [0.72, 0.84],
    out: [wall + 0.07, wall + 0.15],
    colour: townColours.lamplight,
    stuff: "glass",
  });
  box(sheets, stand, {
    along: [u - 0.052, u + 0.052],
    up: [0.84, 0.86],
    out: [wall + 0.058, wall + 0.162],
    colour: townColours.iron,
  });
};

/** The stone a door opens on to. */
const doorstep = (sheets: Sheets, stand: Stand, [a, b]: Span): void => {
  box(sheets, stand, {
    along: [a - 0.06, b + 0.06],
    up: [townSize.sunk, 0.045],
    out: [wall, wall + 0.24],
    colour: townColours.footing,
    without: ["back", "bottom"],
  });
};

/** What's outside a door whatever kind it is: a step, or a ladder down to the sea, and perhaps a lamp. */
const threshold = (sheets: Sheets, stand: Stand, { along, dressed, overSea }: Fitting): void => {
  if (overSea) {
    ladder(sheets, stand, (along[0] + along[1]) / 2);
  } else {
    doorstep(sheets, stand, along);
  }

  if (dressed) {
    lamp(sheets, stand, along[1] + 0.15);
  }
};

/** A house's front door: planked, with a pane in it, a knob, and a little roof over. */
export const doorway = (sheets: Sheets, stand: Stand, fitting: Fitting, paint: Paint): void => {
  const { along, up } = fitting;
  const { wood, roof } = paintLooks[paint];
  const [a, b] = along;
  const middle = (a + b) / 2;

  box(sheets, stand, { along, up, out: [-0.022, 0.022], colour: wood });

  for (const depth of [0.022, -0.022]) {
    pane(sheets, stand, [middle - 0.12, middle + 0.12], [0.55, 0.79], depth);
  }

  blob(sheets, placeOn(stand, b - 0.1, 0.46, 0.04), 0.03, townColours.iron);

  surround(sheets, stand, along, up, false);
  hood(sheets, stand, middle, up[1], roof);
  threshold(sheets, stand, fitting);
};

/** A castle's gate: a pointed arch in a stone surround, with a planked door bound in iron. */
export const gateway = (sheets: Sheets, stand: Stand, fitting: Fitting, paint: Paint): void => {
  const { along, up } = fitting;
  const [a, b] = along;
  const middle = (a + b) / 2;

  box(sheets, stand, { along, up, out: [-0.022, 0.022], colour: paintLooks[paint].wood });

  for (const share of [0.22, 0.58]) {
    const at = up[0] + (up[1] - up[0]) * share;

    box(sheets, stand, {
      along: [a, b],
      up: [at, at + 0.045],
      out: [-0.032, 0.032],
      colour: townColours.iron,
    });
  }

  box(sheets, stand, {
    along: [middle - 0.008, middle + 0.008],
    up,
    out: [-0.026, 0.026],
    colour: townColours.iron,
  });
  surround(sheets, stand, along, up, false);
  pointedHead(sheets, stand, along, up[1], 0.42, [wall - 0.004, 0.004 - wall]);
  threshold(sheets, stand, fitting);
};
