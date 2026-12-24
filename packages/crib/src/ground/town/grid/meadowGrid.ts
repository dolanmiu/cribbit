import { meadowLot } from "../../lot/meadowLot";
import { layGrid, type TownGrid } from "./townGrid";

/**
 * The meadow's plots, the same for everyone. Every crib's blocks and paths
 * are stored by plot, so this pattern can never change without moving what
 * people have built: a test holds it still. The seed was picked, of the first
 * few hundred, for leaving every side of every plot long enough for a door.
 */
export const meadowGrid: TownGrid = layGrid(meadowLot, {
  across: 9,
  down: 7,
  seed: 440,
  rounds: 80,
});
