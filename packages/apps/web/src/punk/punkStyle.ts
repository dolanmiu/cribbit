import type { Paint } from "@punktown/models";

/** Everything a paint decides: the walls' own colour, and the roof and woodwork that go with it. */
export type PaintLook = {
  /** What the palette calls it. */
  readonly label: string;
  readonly wall: string;
  readonly roof: string;
  /** Doors, shutters and awnings. */
  readonly wood: string;
};

/** What every house shares, whatever it's painted. */
export type TownColours = {
  /** Bands between storeys, sills, frames and the edges of roofs. */
  readonly trim: string;
  readonly footing: string;
  readonly glass: string;
  readonly plaster: string;
  /** The beams an upstairs is framed in. */
  readonly timber: string;
  readonly floor: string;
  readonly paving: string;
  /** Quay walls, piles and piers: whatever stands in the water. */
  readonly quay: string;
  readonly quayFoot: string;
  readonly quayBand: string;
  readonly quayWalk: string;
  readonly planks: string;
  readonly piles: string;
  readonly grass: string;
  /** Grass that has been laid on a roof, richer than the lawn so it reads as a garden. */
  readonly turf: string;
  readonly battlement: string;
  readonly chimney: string;
  readonly pots: string;
  /** Lamp posts, hinges and masts. */
  readonly iron: string;
  readonly gold: string;
  readonly lamplight: string;
  readonly leaf: string;
  /** Bushes and climbers: three greens, then two for a bush in full flower. */
  readonly leaves: readonly [string, string, string, string, string];
  readonly soil: string;
  readonly blooms: readonly string[];
  /** Flags strung over a street. */
  readonly flags: readonly string[];
  /** Solar panels, one colour to a roof. */
  readonly panels: readonly string[];
  /** Rain butts, and whatever else is beaten out of copper. */
  readonly copper: string;
  /** Glass a whole room is under. */
  readonly glasshouse: string;
  /** Vents on a roof, and the blades of a wind wheel. */
  readonly enamel: string;
};

/**
 * How often a town does something of its own accord, each from 0 for never to
 * 1 for wherever there's room.
 */
export type TownHabits = {
  /** Roofs laid with turf and planted, rather than tiled. */
  readonly livingRoofs: number;
  /** Roofs with panels on the slopes that face the sun. */
  readonly panels: number;
  /** Chimneys that are an enamelled vent, with no fire under them. */
  readonly vents: number;
  /** Round towers under a dome, and of those, the ones under glass. */
  readonly domes: number;
  readonly glassDomes: number;
  /** Masts that carry a wind wheel rather than a flag. */
  readonly windWheels: number;
  /** Walls in grass with something climbing them. */
  readonly climbers: number;
  /** Tops of castles and keeps that are planted, plot by plot. */
  readonly roofGardens: number;
  /** Strings over a street that carry lanterns rather than flags. */
  readonly lanterns: number;
};

/** The colours of the light at one time of day, as `Daylight` wants them. */
export type SkyLight = {
  readonly sky: string;
  readonly surround: string;
  readonly ambient: string;
  readonly ambientIntensity: number;
  readonly sun: string;
  readonly sunIntensity: number;
};

/**
 * A kind of punk for a town to be: its paints, its materials, the light it
 * stands in, and how often it does each of the things a town can do. It's all
 * data, and nothing about it is stored with a town, so the same blocks can be
 * looked at in another style by swapping this and nothing else.
 */
export type PunkStyle = {
  readonly name: string;
  readonly paints: Readonly<Record<Paint, PaintLook>>;
  readonly colours: TownColours;
  readonly habits: TownHabits;
  /** Broad daylight. The other hours are the same in every style. */
  readonly day: SkyLight;
};
