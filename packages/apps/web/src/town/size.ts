import { storeyHeight, wallHalf } from "@punktown/crib/ground";

/** A house's proportions, in world units, on the same scale as the critters who live in it. */
export const townSize = {
  /** From one floor to the next: room over the tallest critter's ears, and over its bookcase. */
  storey: storeyHeight,
  /** Half a wall's thickness, either side of the line between plots. */
  wall: wallHalf,
  /** Sunk slightly into the meadow so no gap shows under a wall. */
  sunk: -0.06,
  /** How far down what stands in the sea goes, well under the water. */
  seabed: -1.6,
  /** The top of the water, as seen from the land. */
  sea: -1.05,
  /** The pale band round the top of each storey: how deep it is, and how far it stands out. */
  band: { deep: 0.055, out: 0.085 },
  /** The stone round a house's foot. */
  footing: { high: 0.13, out: 0.1 },
  frame: 0.05,
  /** An upstairs of timber: how far it juts out over the storey below, and the beams it's framed in. */
  timber: { juts: 0.1, post: 0.075, rail: 0.06, proud: 0.022 },
  /**
   * Where an opened house's walls are cut through: at the back this far under
   * its topmost ceiling, over every door, and between you and its rooms just
   * under the window sills. The cut waves up and down this much either way, and comes
   * down off a back wall over this far along it at the most.
   */
  opened: { under: 0.1, near: 0.2, wave: 0.04, sweep: 0.5 },
  /** What's left of an upstairs floor by the back walls of a house looked into lower down, and how wavy its edge is. */
  ledge: { reach: 0.32, thick: 0.09, wave: 0.05 },
  /** How far under the floor above a storey's walls stop, so nothing upstairs is ever level with the top of them. */
  sliver: 0.004,
  roof: {
    /** How much higher a roof gets every half plot in from its edge. */
    rise: 0.55,
    /** After this many half plots a roof levels off, so a wide house doesn't grow a hill. */
    steps: 3,
    spire: 1.7,
    /** How far it hangs over the walls, and how much it drops by its edge. */
    over: 0.17,
    drop: 0.1,
    thick: 0.075,
    /** Raised just clear of the top of the walls. */
    lift: 0.07,
  },
} as const;

/** How high the floor of a storey is. */
export const footOf = (storey: number): number => storey * townSize.storey;

/** How high a back wall so many storeys high is cut through, just under its topmost ceiling; one of none at all goes. */
export const crownOf = (storeys: number): number =>
  storeys === 0 ? 0 : footOf(storeys) - townSize.opened.under;
