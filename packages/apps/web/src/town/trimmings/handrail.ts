import { townColours } from "../look/paints";
import { box, type Stand } from "../sheet/shapes";
import type { Sheets } from "../sheet/sheet";

/** How high the top of a railing is. */
export const railHigh = 0.46;

const wide = 0.024;

/** A wooden railing along the whole of a plot's side, just inside its line, with a post halfway. */
export const handrail = (sheets: Sheets, stand: Stand, length: number, foot: number): void => {
  for (const y of [foot + railHigh * 0.54, foot + railHigh]) {
    box(sheets, stand, {
      along: [0, length],
      up: [y - wide, y + wide],
      out: [-0.06, -0.06 + wide * 2],
      colour: townColours.trim,
    });
  }

  box(sheets, stand, {
    along: [length / 2 - 0.03, length / 2 + 0.03],
    up: [foot, foot + railHigh],
    out: [-0.08, -0.02],
    colour: townColours.piles,
    without: ["bottom", "top"],
  });
};
