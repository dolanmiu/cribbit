/** How a plant wired up to something is growing, from how well that is going. */
export type Growth = "wilting" | "growing" | "flowering";

/**
 * How a potted plant grows at `level`, out of 100: it wilts below 40 and
 * flowers from 80. One not wired up yet just grows. The meadow's plant and
 * its card agree, so they're worked out once.
 */
export const growthOf = (level: number | null): Growth => {
  if (level === null) {
    return "growing";
  }

  return level < 40 ? "wilting" : level >= 80 ? "flowering" : "growing";
};
