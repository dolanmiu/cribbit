import type { Tone } from "../building/mode/planViews";
import type { WallPart } from "./wallGeometry";

/** Built walls wear the meadow's own cream, wood and teal so new rooms belong to it. */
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

/** Indoor floors are pale boards, warm against the meadow so rooms read as rooms. */
export const floorColour = "#e4cfa6";

/** Ghost tones: sage for what will be built, terracotta for what will go or cannot. */
export const ghostLooks: Readonly<
  Record<Exclude<Tone, "solid">, { readonly colour: string; readonly opacity: number }>
> = {
  add: { colour: "#7d9d7c", opacity: 0.75 },
  remove: { colour: "#b4756b", opacity: 0.7 },
  blocked: { colour: "#b4756b", opacity: 0.45 },
};
