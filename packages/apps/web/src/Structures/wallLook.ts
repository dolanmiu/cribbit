import type { WallTone } from "../building/mode/wallViews";
import type { WallPart } from "./wallGeometry";

/** Built walls borrow the cottage's palette so new rooms belong to the meadow. */
export const partColours: Readonly<Record<WallPart, string>> = {
  wall: "#f2e6cc",
  door: "#9d7663",
  glass: "#8dbcc0",
};

/** Fittings sit inside the wall's thickness, thinner than the wall around them. */
export const partDepths: Readonly<Record<WallPart, number>> = {
  wall: 1,
  door: 0.5,
  glass: 0.3,
};

/** Ghost tones: sage for what will be built, terracotta for what will go or cannot. */
export const ghostLooks: Readonly<
  Record<Exclude<WallTone, "solid">, { readonly colour: string; readonly opacity: number }>
> = {
  add: { colour: "#7d9d7c", opacity: 0.75 },
  remove: { colour: "#b4756b", opacity: 0.7 },
  blocked: { colour: "#b4756b", opacity: 0.45 },
};
