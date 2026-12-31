import type { Paint } from "@punktown/models";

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
 * have been. `base` is how high its storey's floor is, and `behind` how
 * far back the wall goes, to its face inside.
 */
export const fillOpening = (
  sheets: Sheets,
  stand: Stand,
  fitting: Fitting,
  {
    base,
    paint,
    behind,
  }: { readonly base: number; readonly paint: Paint; readonly behind: number },
): void => {
  const up: Span = [fitting.up[0] + base, fitting.up[1] + base];
  const { wall } = townSize;

  if (fitting.kind === "banner") {
    hangBanner(sheets, stand, fitting, up, paint);
    return;
  }

  reveal(sheets, stand, fitting.along, up, [-behind, wall]);
  fills[fitting.kind](sheets, stand, { ...fitting, up }, paint);
};
