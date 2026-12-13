import { pond } from "../../MeadowScenery/sceneryLayout";

/**
 * How a swimmer's ripples spread: rings that start at its middle and widen
 * as they fade, a few at once, one after another. They spread no further
 * than the pool's stone edge from where anyone swims in it, which hides them.
 */
export const ripples = { count: 3, life: 2.4, from: 0.3, to: 0.6, peak: 0.9 } as const;

/** How a swimmer splashes: drops thrown up round it as it paddles, every so often. */
export const splashes = { count: 6, every: 1.6, life: 0.7, reach: 0.3, height: 0.22 } as const;

/** One of a swimmer's rings at `seconds`: how wide it has spread and how faint it is. */
export const rippleAt = (
  index: number,
  seconds: number,
): { readonly radius: number; readonly opacity: number } => {
  const through = (((seconds / ripples.life + index / ripples.count) % 1) + 1) % 1;

  return {
    radius: ripples.from + (ripples.to - ripples.from) * through,
    opacity: ripples.peak * (1 - through),
  };
};

/**
 * One of a swimmer's splash drops at `seconds`, flung out on its own heading
 * and falling back in, or hidden (size 0) between splashes.
 */
export const dropAt = (
  index: number,
  seconds: number,
): { readonly x: number; readonly y: number; readonly z: number; readonly size: number } => {
  const into = (((seconds % splashes.every) + splashes.every) % splashes.every) / splashes.life;

  if (into >= 1) {
    return { x: 0, y: 0, z: 0, size: 0 };
  }

  const heading = (index / splashes.count) * 2 * Math.PI + Math.floor(seconds / splashes.every);
  const out = splashes.reach * into;

  return {
    x: Math.cos(heading) * out,
    y: splashes.height * Math.sin(Math.PI * into),
    z: Math.sin(heading) * out,
    size: 0.03 * (1 - into * 0.5),
  };
};

/**
 * How high the pond's water stands at `x`, `z`: it's drawn as a low dome,
 * highest in the middle, so a critter swimming further in sinks deeper.
 */
export const pondSurfaceAt = (x: number, z: number): number => {
  const out = ((x - pond.at.x) / pond.radiusX) ** 2 + ((z - pond.at.z) / pond.radiusZ) ** 2;

  return pond.height * (1 + Math.sqrt(Math.max(0, 1 - out)));
};
