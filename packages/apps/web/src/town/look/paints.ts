import type { Look } from "@punktown/crib/ground";
import type { Paint } from "@punktown/models";

import { townStyle } from "../../punk/townStyle";
import type { Stuff } from "../sheet/sheet";

/** The colours houses are painted. Each brings its own roof and door, so nobody has to choose more than one. */
export const paintLooks = townStyle.paints;

/** What every house shares, whatever it's painted. */
export const townColours = townStyle.colours;

/** How often a town does each of the things it does by itself. */
export const townHabits = townStyle.habits;

/** Castles are cut from stone, whatever they're washed with, so their paint is a little weathered. */
const weathered = { towards: "#d3c6a3", by: 0.42 } as const;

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
