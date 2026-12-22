import { hashOf } from "@cribbit/crib";

import type { Tone } from "../building/mode/planViews";
import type { WallPart } from "./wallGeometry";

/**
 * The colours houses are painted, bright as a harbour town's. Terracotta is
 * left out, since it means "remove" while building.
 */
const housePaints = [
  "#4fb8c4",
  "#f4d35e",
  "#eae3d6",
  "#e4545a",
  "#6f8fe0",
  "#f3925b",
  "#3fb98f",
  "#c0567d",
  "#f0b8a0",
] as const;

/**
 * The colour a house is painted, from its own id, so it's the same for every
 * player and keeps when the house is built on to. A wall that's part of none
 * is plain.
 */
export const housePaint = (house: string | null): string => {
  return house === null ? "#eae3d6" : housePaints[hashOf(house) % housePaints.length];
};

/** What every house shares, whatever it's painted: doors, panes, and its stone, trim and frames. */
export const partColours: Readonly<Record<Exclude<WallPart, "wall">, string>> = {
  door: "#8a4b3f",
  glass: "#5fa9c4",
  footing: "#8f9aa9",
  coping: "#f3ece0",
  frame: "#fbf8f1",
};

/** Fittings sit inside the wall's thickness, thinner than the wall around them, and trim stands proud of it. */
export const partDepths: Readonly<Record<WallPart, number>> = {
  wall: 1,
  door: 0.5,
  glass: 0.3,
  footing: 1.5,
  coping: 1.45,
  frame: 1.35,
};

/** Indoor floors are warm boards, apart from the meadow so rooms read as rooms. */
export const floorColour = "#dcb27c";

/** Ghost tones: sage for what will be built, terracotta for what will go or cannot. */
export const ghostLooks: Readonly<
  Record<Exclude<Tone, "solid">, { readonly colour: string; readonly opacity: number }>
> = {
  add: { colour: "#7d9d7c", opacity: 0.75 },
  remove: { colour: "#b4756b", opacity: 0.7 },
  blocked: { colour: "#b4756b", opacity: 0.45 },
};
