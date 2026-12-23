import { clampToLot } from "@cribbit/crib/ground";

import type { BuildModeState } from "./buildModeState";
import { buildTools } from "./buildTools";
import { type Anchor, snapToPlan } from "./snapping";
import { strokeEnds } from "./strokePaths";

/**
 * Where to mark the ground while drawing walls: the point a wall would start
 * from, or where the one being drawn would end. Other tools point at walls, which
 * show their own previews, so they need no marker.
 */
export const cursorMarker = (state: BuildModeState): Anchor | null => {
  const { cursor, plan, lot } = state;

  if (buildTools[state.tool].gesture.kind !== "draw") {
    return null;
  }

  switch (cursor.kind) {
    case "hover":
      return snapToPlan(plan, clampToLot(lot, cursor.pointer.at), []);
    case "stroke":
      return strokeEnds(plan, lot, cursor.points, cursor.straight).end;
    case "idle":
    case "slide":
    case "erase":
      return null;
  }
};
