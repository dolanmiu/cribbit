import type { BlockData } from "@punktown/crib/views";

export type Series = BlockData<"chart">["series"][number];

/** Round steps up a scale, from nought, with the top one at or over the highest value. */
export const ticksUpTo = (highest: number, about = 4): readonly number[] => {
  if (highest <= 0) {
    return [0, 1];
  }

  const rough = highest / about;
  const size = 10 ** Math.floor(Math.log10(rough));
  const step = ([1, 2, 2.5, 5, 10].find((times) => times * size >= rough) ?? 10) * size;

  return Array.from({ length: Math.ceil(highest / step) + 1 }, (_, index) => index * step);
};

/** Every place along the bottom, in order, across all the series. */
export const placesOf = (series: readonly Series[]): readonly string[] => {
  return [...new Set(series.flatMap(({ points }) => points.map(({ x }) => x)))];
};

export const valueAt = (series: Series, place: string): number | undefined => {
  return series.points.find(({ x }) => x === place)?.y;
};

/** Which places to name along the bottom, so their names never touch. */
export const namedPlaces = (count: number, width: number, each = 64): ReadonlySet<number> => {
  const step = Math.max(1, Math.ceil(count / Math.max(1, Math.floor(width / each))));

  return new Set(
    Array.from({ length: count }, (_, index) => index).filter(
      (index) => (count - 1 - index) % step === 0,
    ),
  );
};
