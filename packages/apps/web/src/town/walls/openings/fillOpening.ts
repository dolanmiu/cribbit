import type { Paint } from "@cribbit/models";

import type { Span, Stand } from "../../sheet/shapes";
import type { Sheets } from "../../sheet/sheet";
import { townSize } from "../../size";
import type { Fitting, FittingKind } from "../facades";
import { hangBanner } from "./banner";
import { doorway, gateway } from "./doors";
import { reveal } from "./frames";
import { narrowWindow, wideWindow } from "./windows";

type Fill = (sheets: Sheets, stand: Stand, fitting: Fitting, paint: Paint) => void;

const fills: Readonly<Record<Exclude<FittingKind, "banner">, Fill>> = {
  door: doorway,
  gate: gateway,
  window: wideWindow,
  shop: wideWindow,
  lancet: narrowWindow,
  slit: narrowWindow,
};

/**
 * Everything that fills one hole in a wall, from the ground floor's door to
 * the flowers under a window upstairs, or a banner hung over where one might
 * have been. `base` is how high its storey's floor is; `inside` says the wall
 * is seen from both sides, as only the ground floor's ever is.
 */
export const fillOpening = (
  sheets: Sheets,
  stand: Stand,
  fitting: Fitting,
  {
    base,
    paint,
    inside,
  }: { readonly base: number; readonly paint: Paint; readonly inside: boolean },
): void => {
  const up: Span = [fitting.up[0] + base, fitting.up[1] + base];
  const { wall } = townSize;

  if (fitting.kind === "banner") {
    hangBanner(sheets, stand, fitting, up, paint);
    return;
  }

  reveal(sheets, stand, fitting.along, up, inside ? [-wall, wall] : [-0.02, wall]);
  fills[fitting.kind](sheets, stand, { ...fitting, up }, paint);
};
