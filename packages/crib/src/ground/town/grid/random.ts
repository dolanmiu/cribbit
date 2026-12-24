import { hashOf } from "../../../hashOf";

/**
 * A run of numbers from 0 up to 1 that is the same on every computer for the
 * same `seed` (Mulberry32), for laying things out by chance that everyone must
 * see alike.
 */
export const seededRandom = (seed: number): (() => number) => {
  let state = seed >>> 0;

  return () => {
    state = (state + 0x6d2b79f5) >>> 0;

    let mixed = Math.imul(state ^ (state >>> 15), state | 1);

    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);

    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
};

/** A number from 0 up to 1 that goes with `name`, the same for everyone, for settling small things by chance. */
export const chanceOf = (name: string): number => seededRandom(hashOf(name))();

/** `items` in an order picked by `random`. */
export const shuffled = <Item>(items: readonly Item[], random: () => number): Item[] => {
  const order = [...items];

  for (let last = order.length - 1; last > 0; last -= 1) {
    const pick = Math.floor(random() * (last + 1));

    [order[last], order[pick]] = [order[pick], order[last]];
  }

  return order;
};
