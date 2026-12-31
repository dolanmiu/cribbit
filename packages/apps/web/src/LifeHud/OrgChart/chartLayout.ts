import { hireStanding, type StoredHire } from "@punktown/crib";

import { settled, type Spread, spread } from "./spread";

/** A place in the chart: how far across, counted in critters, and how many rows down. */
export type ChartSpot = { readonly across: number; readonly row: number };

/** The chart, laid out: where each critter with a job or a team stands, and the lines between them. */
export type Chart = {
  readonly critters: readonly (ChartSpot & { readonly id: string })[];
  /** Each hire, and each offer of one, with where its line goes from the manager down. */
  readonly lines: readonly { readonly hire: StoredHire; readonly path: readonly ChartSpot[] }[];
  /** The critters who neither work for anyone nor manage anyone. */
  readonly alone: readonly string[];
  /** How many critters across it is, and how many rows deep. */
  readonly across: number;
  readonly rows: number;
};

/** What stands in a row: a critter, or a line on its way past to a row further down. */
type Stop = {
  readonly key: string;
  readonly row: number;
  /** Half the room it takes up, in critters. */
  readonly half: number;
};

const critterHalf = 0.5;
const passingHalf = 0.16;

/** Everyone work handed to any of `found` could reach along `hires`, themselves included. */
const reachedFrom = (
  hires: readonly StoredHire[],
  found: ReadonlySet<string>,
): ReadonlySet<string> => {
  const next = new Set([
    ...found,
    ...hires.filter(({ manager }) => found.has(manager)).map(({ hired }) => hired),
  ]);

  return next.size === found.size ? found : reachedFrom(hires, next);
};

/**
 * The hires to draw: those in force, then what's on offer. Two offers made at
 * once could have work go round in a circle until one is turned down, and
 * those have no order to be drawn in, so the later one waits off the chart.
 */
const drawnOf = (hires: readonly StoredHire[], ids: ReadonlySet<string>): readonly StoredHire[] => {
  const standing = (wanted: "hired" | "offered") =>
    hires.filter(
      (hire) => hireStanding(hire) === wanted && ids.has(hire.manager) && ids.has(hire.hired),
    );

  return [...standing("hired"), ...standing("offered")].reduce<readonly StoredHire[]>(
    (drawn, hire) =>
      reachedFrom(drawn, new Set([hire.hired])).has(hire.manager) ? drawn : [...drawn, hire],
    [],
  );
};

/** How far down each critter stands: under every one of its managers, and no further than it need be. */
const rowsOf = (drawn: readonly StoredHire[]): ReadonlyMap<string, number> => {
  const ids = [...new Set(drawn.flatMap(({ manager, hired }) => [manager, hired]))];
  // Everyone moves down until they're under all their managers, a row at a time.
  const lower = (depths: ReadonlyMap<string, number>): ReadonlyMap<string, number> => {
    const depthOf = (id: string): number => depths.get(id) ?? 0;
    const high = drawn.filter(({ manager, hired }) => depthOf(hired) <= depthOf(manager));

    return high.length === 0
      ? depths
      : lower(
          new Map([...depths, ...high.map(({ hired }) => [hired, depthOf(hired) + 1] as const)]),
        );
  };
  const deepest = lower(new Map(ids.map((id) => [id, 0])));

  // One with no manager of its own stands just over its team, not at the top of everyone else's.
  return new Map(
    ids.map((id) => {
      const team = drawn.filter(({ manager }) => manager === id);
      const managed = drawn.some(({ hired }) => hired === id);

      return [
        id,
        managed || team.length === 0
          ? (deepest.get(id) ?? 0)
          : Math.min(...team.map(({ hired }) => deepest.get(hired) ?? 0)) - 1,
      ];
    }),
  );
};

/** Everything a hire's line runs through, from the manager's row to the critter's. */
const stopsOf = (hire: StoredHire, rows: ReadonlyMap<string, number>): readonly Stop[] => {
  const [from, to] = [hire.manager, hire.hired].map((id) => rows.get(id) ?? 0);

  return Array.from({ length: to - from + 1 }, (_, down) => {
    const row = from + down;
    const end = row === from ? hire.manager : row === to ? hire.hired : null;

    return end === null
      ? { key: `${hire.manager}>${hire.hired}:${row}`, row, half: passingHalf }
      : { key: end, row, half: critterHalf };
  });
};

type Laid = Spread<Stop>;

/** How many of the lines between one row and the next cross, each `joined` a stop to one below it. */
const crossingsIn = (
  joined: readonly (readonly [Stop, Stop])[],
  { at }: Pick<Laid, "at">,
): number => {
  const acrossOf = ({ key }: Stop): number => at.get(key) ?? 0;

  return joined.flatMap(([from, to], index) =>
    joined
      .slice(index + 1)
      .filter(
        ([otherFrom, otherTo]) =>
          otherFrom.row === from.row &&
          (acrossOf(from) - acrossOf(otherFrom)) * (acrossOf(to) - acrossOf(otherTo)) < 0,
      ),
  ).length;
};

/** How many times the rows are gone over to untangle the lines between them, and then to settle. */
const sweeps = 6;

/**
 * Lays out who works for whom as an org chart: a critter stands under all of
 * its managers, and each row is put in the order that crosses the fewest
 * lines, over and under whoever it's joined to. It's worked out from the
 * hires alone, so the chart needs no arranging and is the same for everybody.
 */
export const chartLayout = (ids: readonly string[], hires: readonly StoredHire[]): Chart => {
  const drawn = drawnOf(hires, new Set(ids));
  const rows = rowsOf(drawn);
  const lines = drawn.map((hire) => ({ hire, stops: stopsOf(hire, rows) }));
  const stops = [
    // In the household's own order to start with, so the chart holds still as hires come and go.
    ...ids
      .filter((id) => rows.has(id))
      .map((id) => ({ key: id, row: rows.get(id) ?? 0, half: critterHalf })),
    ...lines.flatMap((line) => line.stops.slice(1, -1)),
  ];
  const depth = Math.max(0, ...stops.map(({ row }) => row + 1));
  const joined = lines.flatMap((line) =>
    line.stops.slice(1).map((stop, index) => [line.stops[index], stop] as const),
  );
  const above = (key: string) =>
    joined.filter(([, to]) => to.key === key).map(([from]) => from.key);
  const below = (key: string) =>
    joined.filter(([from]) => from.key === key).map(([, to]) => to.key);

  const start = Array.from({ length: depth }, (_, row) => stops.filter((stop) => stop.row === row));
  const tries = Array.from({ length: sweeps }).reduce<readonly Laid[]>(
    (laid, _, sweep) => {
      const downwards = sweep % 2 === 0;
      const { rows: ordered, at } = laid[laid.length - 1];

      return [...laid, spread(ordered, at, downwards ? above : below, downwards)];
    },
    [settled(start)],
  );
  const sorted = tries.reduce((best, next) =>
    crossingsIn(joined, next) < crossingsIn(joined, best) ? next : best,
  );
  const { at } = Array.from({ length: sweeps }).reduce<Laid>(
    (laid) => spread(laid.rows, laid.at, (key) => [...above(key), ...below(key)], true, false),
    sorted,
  );
  const left =
    stops.length === 0 ? 0 : Math.min(...stops.map(({ key, half }) => (at.get(key) ?? 0) - half));
  const spotOf = ({ key, row }: Stop): ChartSpot => ({ across: (at.get(key) ?? 0) - left, row });

  return {
    critters: start
      .flat()
      .filter(({ key }) => rows.has(key))
      .map((stop) => ({ id: stop.key, ...spotOf(stop) }))
      .sort((a, b) => a.row - b.row || a.across - b.across),
    lines: lines.map((line) => ({ hire: line.hire, path: line.stops.map(spotOf) })),
    alone: ids.filter((id) => !rows.has(id)),
    across: Math.max(0, ...stops.map((stop) => spotOf(stop).across + stop.half)),
    rows: depth,
  };
};
