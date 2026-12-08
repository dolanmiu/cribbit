/**
 * Seconds from 0 up to `period`, from a critter's id, so each critter's small
 * moments and wanderings come at a time of its own, but at the same time for
 * every player.
 */
export const phaseOf = (id: string, period: number): number => {
  return [...id].reduce((sum, letter) => sum + letter.charCodeAt(0) * 7, 0) % period;
};
