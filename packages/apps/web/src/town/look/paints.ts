import type { Look } from "@punktown/crib/ground";
import type { Paint } from "@punktown/models";

import type { Stuff } from "../sheet/sheet";

/** Everything a paint decides: the walls' own colour, and the roof and woodwork that go with it. */
export type PaintLook = {
  /** What the palette calls it. */
  readonly label: string;
  readonly wall: string;
  readonly roof: string;
  /** Doors, shutters and awnings. */
  readonly wood: string;
};

/**
 * The colours houses are painted, bright as a harbour town's. Each picks its
 * own roof and door, warm against cool, so any house looks chosen and nobody
 * has to choose more than one colour.
 */
export const paintLooks: Readonly<Record<Paint, PaintLook>> = {
  teal: { label: "Teal", wall: "#4fb8c4", roof: "#d2714f", wood: "#f4d98b" },
  sunflower: { label: "Sunflower", wall: "#f4d35e", roof: "#5f7d9c", wood: "#3d6f8e" },
  cream: { label: "Cream", wall: "#eee6d8", roof: "#cf6a48", wood: "#4d8f86" },
  poppy: { label: "Poppy", wall: "#e4595d", roof: "#5a6c84", wood: "#f3ead9" },
  bluebell: { label: "Bluebell", wall: "#7394e2", roof: "#dd9355", wood: "#fbf3e2" },
  apricot: { label: "Apricot", wall: "#f39a63", roof: "#4f828c", wood: "#7c3f3a" },
  mint: { label: "Mint", wall: "#4cbf97", roof: "#bd5b45", wood: "#fbe9c0" },
  berry: { label: "Berry", wall: "#c35d84", roof: "#606490", wood: "#f6d9a8" },
  blush: { label: "Blush", wall: "#f2bda6", roof: "#8f6152", wood: "#5b8a8f" },
  stone: { label: "Stone", wall: "#cdc6ba", roof: "#4f6a86", wood: "#8a5f43" },
};

/** What every house shares, whatever it's painted. */
export const townColours = {
  /** Bands between storeys, sills, frames and the edges of roofs. */
  trim: "#f7f1e4",
  footing: "#98a1ae",
  glass: "#6fb0c8",
  plaster: "#efe5d3",
  /** The beams an upstairs is framed in. */
  timber: "#74503c",
  floor: "#dcb27c",
  paving: "#d3c1b0",
  /** Quay walls, piles and piers: whatever stands in the water. */
  quay: "#8b97a8",
  quayFoot: "#6f7f92",
  quayBand: "#b8565a",
  quayWalk: "#cdbdb1",
  planks: "#c89b6c",
  piles: "#8a6248",
  grass: "#9cbc68",
  battlement: "#b9b0a4",
  chimney: "#b9786a",
  pots: "#8d5146",
  iron: "#3b4660",
  gold: "#f8cf55",
  lamplight: "#ffd982",
  leaf: "#6aa85e",
  /** Bushes and climbers, some already turning. */
  leaves: ["#6aa85e", "#569355", "#83b562", "#e08b4a", "#c96348"],
  soil: "#8a6248",
  blooms: ["#ef5a62", "#f8cf55", "#fbf3f0", "#8f7fd6", "#f08fb0"],
} as const;

/** Castles are cut from stone, whatever they're washed with, so their paint is a little weathered. */
const weathered = { towards: "#c6bcae", by: 0.42 } as const;

const channels = (colour: string): number[] =>
  [1, 3, 5].map((at) => Number.parseInt(colour.slice(at, at + 2), 16));

/** `from` with some of `to` in it: none at 0, and nothing but at 1. */
export const mixed = (from: string, to: string, by: number): string => {
  const ends = channels(to);

  return `#${channels(from)
    .map((channel, index) => Math.round(channel + (ends[index] - channel) * by))
    .map((channel) => channel.toString(16).padStart(2, "0"))
    .join("")}`;
};

/** What a building's outside walls are made of, and their colour. */
export const wallsOf = ({
  paint,
  battlements,
}: Look): { readonly stuff: Stuff; readonly colour: string } => {
  const { wall } = paintLooks[paint];

  return battlements
    ? { stuff: "stone", colour: mixed(wall, weathered.towards, weathered.by) }
    : { stuff: "brick", colour: wall };
};

/** How far the paint on a timbered upstairs is whitened, so its dark beams stand out against it. */
const limewash = { towards: "#fbf2e0", by: 0.56 } as const;

/** The plaster between the beams of a house painted `paint`. */
export const plasterOf = (paint: Paint): string => {
  return mixed(paintLooks[paint].wall, limewash.towards, limewash.by);
};
