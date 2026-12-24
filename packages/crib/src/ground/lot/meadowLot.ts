import type { Area } from "./lot";

/**
 * How much of the sea is the household's to build on. It's all open water to
 * begin with; every bit of land is put there by somebody.
 */
export const meadowLot: Area = { minX: -14, maxX: 14, minZ: -10, maxZ: 10 };
