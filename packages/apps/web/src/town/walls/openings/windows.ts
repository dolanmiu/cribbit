import type { Paint } from "@cribbit/models";

import { paintLooks, townColours } from "../../look/paints";
import { blob, box, placeOn, type Span, type Stand, wayFrom } from "../../sheet/shapes";
import type { Sheets } from "../../sheet/sheet";
import { townSize } from "../../size";
import type { Fitting } from "../facades";
import { pane, pointedHead, surround } from "./frames";

const { frame, wall } = townSize;

/** A box of flowers under a window, each bloom a colour of its own. */
const flowerBox = (sheets: Sheets, stand: Stand, [a, b]: Span, low: number): void => {
  const across = b - a;
  const top = low - frame + 0.01;

  box(sheets, stand, {
    along: [a, b],
    up: [top - 0.09, top],
    out: [wall, wall + 0.13],
    colour: townColours.soil,
    without: ["back"],
  });

  for (const [index, share] of [0.12, 0.37, 0.62, 0.87].entries()) {
    const at = placeOn(stand, a + across * share, top + 0.035, wall + 0.075);
    const { blooms, leaf } = townColours;

    blob(sheets, [at[0], at[1] - 0.02, at[2]], 0.065, leaf);
    blob(
      sheets,
      [at[0], at[1] + 0.035, at[2]],
      0.042,
      blooms[(index + Math.round(Math.abs(at[0] + at[2]) * 7)) % blooms.length],
    );
  }
};

/** A striped awning over a shop front. */
const awning = (sheets: Sheets, stand: Stand, [a, b]: Span, high: number, wood: string): void => {
  const stripes = 6;
  const [from, across] = [a - 0.06, b - a + 0.12];
  const [top, foot, out] = [high + 0.14, high - 0.02, wall + 0.34];

  for (let stripe = 0; stripe < stripes; stripe += 1) {
    const [u, v] = [from + (across * stripe) / stripes, from + (across * (stripe + 1)) / stripes];
    const colour = stripe % 2 === 0 ? wood : townColours.trim;
    const slope = [
      placeOn(stand, u, top, wall),
      placeOn(stand, v, top, wall),
      placeOn(stand, v, foot, out),
      placeOn(stand, u, foot, out),
    ];

    sheets.face("plain", { corners: slope, facing: [0, 1, 0], colour });
    sheets.face("plain", { corners: slope, facing: [0, -1, 0], colour });
    sheets.face("plain", {
      corners: [
        slope[3],
        slope[2],
        placeOn(stand, v, foot - 0.07, out),
        placeOn(stand, u, foot - 0.07, out),
      ],
      facing: wayFrom(stand, 0, 0, 1),
      colour,
    });
  }
};

/** A tall pointed window, or a slit just wide enough to look out of. */
export const narrowWindow = (sheets: Sheets, stand: Stand, { kind, along, up }: Fitting): void => {
  const [a, b] = along;

  pane(sheets, stand, along, up, 0);

  if (kind === "slit") {
    return;
  }

  surround(sheets, stand, along, up, true);
  pointedHead(sheets, stand, along, up[1], 0.24, [wall - 0.004, 0.004 - wall]);
  box(sheets, stand, {
    along: [(a + b) / 2 - 0.012, (a + b) / 2 + 0.012],
    up,
    out: [-0.012, 0.02],
    colour: townColours.trim,
    without: ["top", "bottom"],
  });
};

/** A house's window, or a shop's with an awning over it, with whatever dresses it. */
export const wideWindow = (
  sheets: Sheets,
  stand: Stand,
  { kind, along, up, shuttered, dressed }: Fitting,
  paint: Paint,
): void => {
  const { wood } = paintLooks[paint];
  const [a, b] = along;
  const [low, high] = up;
  const middle = (low + high) / 2;
  const glazing = (part: Span, tall: Span) =>
    box(sheets, stand, {
      along: part,
      up: tall,
      out: [-0.012, 0.02],
      colour: townColours.trim,
      without: ["top", "bottom"],
    });

  pane(sheets, stand, along, up, 0);
  surround(sheets, stand, along, up, true);
  glazing([(a + b) / 2 - 0.014, (a + b) / 2 + 0.014], up);

  if (kind === "shop") {
    glazing([a + (b - a) / 4 - 0.01, a + (b - a) / 4 + 0.01], up);
    glazing([b - (b - a) / 4 - 0.01, b - (b - a) / 4 + 0.01], up);
    awning(sheets, stand, along, high, wood);
    return;
  }

  glazing(along, [middle - 0.014, middle + 0.014]);

  if (shuttered) {
    for (const [from, to] of [
      [a - frame - 0.17, a - frame - 0.01],
      [b + frame + 0.01, b + frame + 0.17],
    ]) {
      box(sheets, stand, {
        along: [from, to],
        up,
        out: [wall, wall + 0.03],
        colour: wood,
        without: ["back"],
      });
    }
  }

  if (dressed) {
    flowerBox(sheets, stand, along, low);
  }
};
