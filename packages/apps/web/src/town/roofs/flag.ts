import { chanceOf, type Vec2 } from "@punktown/crib/ground";

import { townColours } from "../look/paints";
import { blob, box, placeOn, type Stand } from "../sheet/shapes";
import type { Sheets } from "../sheet/sheet";

/** A flag flying from a pole, with its foot at `foot` over a place. */
export const raiseFlag = (
  sheets: Sheets,
  { x, z }: Vec2,
  foot: number,
  /** Its cloth. */
  colour: string,
  /** Which way it blows, as an angle; every flag in the town much the same way. */
  wind = chanceOf(`wind ${x.toFixed(2)}`) * 0.5 - 0.5,
): void => {
  const along = { x: Math.cos(wind), z: Math.sin(wind) };
  const stand: Stand = { at: { x, z }, along, out: { x: along.z, z: -along.x } };

  box(sheets, stand, {
    along: [-0.016, 0.016],
    up: [foot - 0.12, foot + 0.62],
    out: [-0.016, 0.016],
    colour: townColours.iron,
  });
  blob(sheets, [x, foot + 0.65, z], 0.045, townColours.gold);

  for (const way of [1, -1]) {
    sheets.face("plain", {
      corners: [
        placeOn(stand, 0.016, foot + 0.58, 0),
        placeOn(stand, 0.46, foot + 0.45, 0.05),
        placeOn(stand, 0.016, foot + 0.32, 0),
      ],
      facing: [stand.out.x * way, 0, stand.out.z * way],
      colour,
    });
  }
};
