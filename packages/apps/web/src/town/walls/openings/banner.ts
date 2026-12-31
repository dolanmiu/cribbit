import type { Paint } from "@punktown/models";

import { paintLooks, townColours } from "../../look/paints";
import { box, placeOn, type Span, type Stand, wayFrom } from "../../sheet/shapes";
import type { Sheets } from "../../sheet/sheet";
import { townSize } from "../../size";
import type { Fitting } from "../facades";

const { wall } = townSize;

/** A long flag hung flat against a wall, cut to a swallowtail. */
export const hangBanner = (
  sheets: Sheets,
  stand: Stand,
  { along: [a, b] }: Pick<Fitting, "along">,
  [low, high]: Span,
  paint: Paint,
): void => {
  const middle = (a + b) / 2;
  const depth = wall + 0.03;
  const cloth = paintLooks[paint].roof;
  const at = (u: number, y: number, d = depth) => placeOn(stand, u, y, d);
  const facing = wayFrom(stand, 0, 0, 1);

  box(sheets, stand, {
    along: [a - 0.04, b + 0.04],
    up: [high, high + 0.03],
    out: [wall, wall + 0.05],
    colour: townColours.iron,
  });

  for (const [from, to] of [
    [a, middle],
    [middle, b],
  ]) {
    const outer = from === a ? from : to;

    sheets.face("plain", {
      corners:
        from === a
          ? [at(outer, low), at(middle, low + 0.14), at(middle, high), at(outer, high)]
          : [at(middle, low + 0.14), at(outer, low), at(outer, high), at(middle, high)],
      facing,
      colour: cloth,
    });
  }

  sheets.face("plain", {
    corners: [
      at(middle, high - 0.42, depth + 0.004),
      at(middle + 0.09, high - 0.29, depth + 0.004),
      at(middle, high - 0.16, depth + 0.004),
      at(middle - 0.09, high - 0.29, depth + 0.004),
    ],
    facing,
    colour: townColours.trim,
  });
};
