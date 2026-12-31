import type { TankBand } from "@punktown/crib";

/** A spread of `count` numbers from 0 to 1 that looks scattered but is the same every time it's drawn. */
export const scatter = (count: number, seed: number): readonly number[] => {
  return Array.from({ length: count }, (_, index) => {
    const value = Math.sin((index + 1) * 12.9898 + seed * 78.233) * 43758.5453;

    return value - Math.floor(value);
  });
};

/** How many smudges or green patches a tank's glass shows at each band of clean. */
export const marksAt: Readonly<Record<TankBand, number>> = { fine: 0, fading: 3, neglected: 7 };
