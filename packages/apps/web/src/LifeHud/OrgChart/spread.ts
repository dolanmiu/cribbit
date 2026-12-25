/** Something with a place in a row of the chart, and half the room it takes up. */
type Placed = { readonly key: string; readonly half: number };

/** Rows of things, in order, and how far across each stands. */
export type Spread<Item extends Placed> = {
  readonly rows: readonly (readonly Item[])[];
  readonly at: ReadonlyMap<string, number>;
};

const mean = (values: readonly number[]): number =>
  values.reduce((sum, value) => sum + value, 0) / values.length;

/**
 * Puts `items` as near as they'll go to where each wants to be, in the order
 * given and without any two overlapping. Those that would overlap are stood
 * side by side, round the middle of where they all wanted to be.
 */
const fit = (items: readonly Placed[], wanted: readonly number[]): readonly number[] => {
  const offsets = items.reduce<readonly number[]>(
    (sums, { half }, index) =>
      index === 0 ? [0] : [...sums, sums[index - 1] + items[index - 1].half + half],
    [],
  );
  const blocks = wanted
    .map((want, index) => [want - offsets[index]])
    .reduce<readonly (readonly number[])[]>((done, next) => {
      const merge = (
        before: readonly (readonly number[])[],
        block: readonly number[],
      ): readonly (readonly number[])[] => {
        const last = before.at(-1);

        return last !== undefined && mean(last) > mean(block)
          ? merge(before.slice(0, -1), [...last, ...block])
          : [...before, block];
      };

      return merge(done, next);
    }, []);

  return blocks
    .flatMap((block) => block.map(() => mean(block)))
    .map((start, index) => start + offsets[index]);
};

/** Each row stood side by side, centred, before anything is known of who's joined to whom. */
export const settled = <Item extends Placed>(rows: readonly (readonly Item[])[]): Spread<Item> => ({
  rows,
  at: new Map(
    rows.flatMap((row) => {
      const placed = fit(
        row,
        row.map(() => 0),
      );

      return row.map(({ key }, index) => [key, placed[index]] as const);
    }),
  ),
});

/**
 * Goes over the rows once, from the top or from the bottom, moving each thing
 * towards the middle of whatever `joinedTo` says it's joined to, and with
 * `reorder` letting things in a row change places on the way.
 */
export const spread = <Item extends Placed>(
  rows: readonly (readonly Item[])[],
  at: ReadonlyMap<string, number>,
  joinedTo: (key: string) => readonly string[],
  downwards: boolean,
  reorder = true,
): Spread<Item> => {
  const swept = (downwards ? rows : [...rows].reverse()).reduce<Spread<Item>>(
    (done, row) => {
      const wants = new Map(
        row.map(({ key }) => {
          const ends = joinedTo(key).map((end) => done.at.get(end) ?? 0);

          return [key, ends.length === 0 ? (done.at.get(key) ?? 0) : mean(ends)] as const;
        }),
      );
      const wantOf = ({ key }: Item): number => wants.get(key) ?? 0;
      const ordered = reorder ? [...row].sort((a, b) => wantOf(a) - wantOf(b)) : row;
      const placed = fit(ordered, ordered.map(wantOf));

      return {
        rows: [...done.rows, ordered],
        at: new Map([
          ...done.at,
          ...ordered.map(({ key }, index) => [key, placed[index]] as const),
        ]),
      };
    },
    { rows: [], at },
  );

  return downwards ? swept : { ...swept, rows: [...swept.rows].reverse() };
};
