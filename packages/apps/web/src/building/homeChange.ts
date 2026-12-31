import type { HomePlan } from "@punktown/crib/ground";

/** What became of one entry: what it was, and what it is now; `undefined` for not being there. */
type Entry = { readonly before: unknown; readonly after: unknown };

type Entries = Readonly<Record<string, Entry>>;

/** The parts of a plan anything can be built in. */
const parts = ["land", "blocks", "paths", "nodes", "walls", "openings"] as const;

type Part = (typeof parts)[number];

/**
 * What one stroke of building did to the plan, entry by entry, so it can be
 * taken back by itself and leave alone whatever anyone else has built since.
 */
export type HomeChange = Readonly<Record<Part, Entries>>;

export const noChange: HomeChange = {
  land: {},
  blocks: {},
  paths: {},
  nodes: {},
  walls: {},
  openings: {},
};

type Contents = Readonly<Record<string, unknown>>;

const partsOf = ({ town, drawn }: HomePlan): Readonly<Record<Part, Contents>> => ({
  ...town,
  nodes: drawn.nodes,
  walls: drawn.walls,
  openings: drawn.openings,
});

/** Whether two plain values hold the same data, as a plan stored and read back does. */
const sameData = (a: unknown, b: unknown): boolean => {
  if (a === b) {
    return true;
  }

  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) {
    return false;
  }

  const [own, other] = [a as Contents, b as Contents];
  const keys = Object.keys(own);

  return (
    keys.length === Object.keys(other).length &&
    keys.every((key) => Object.hasOwn(other, key) && sameData(own[key], other[key]))
  );
};

const mapParts = (work: (part: Part) => Entries): HomeChange =>
  Object.fromEntries(parts.map((part) => [part, work(part)])) as HomeChange;

/** What changed between one plan and the next. */
export const changeBetween = (before: HomePlan, after: HomePlan): HomeChange => {
  const [was, is] = [partsOf(before), partsOf(after)];

  return mapParts((part) =>
    was[part] === is[part]
      ? {}
      : Object.fromEntries(
          [...new Set([...Object.keys(was[part]), ...Object.keys(is[part])])]
            .filter((key) => !sameData(was[part][key], is[part][key]))
            .map((key) => [key, { before: was[part][key], after: is[part][key] }]),
        ),
  );
};

export const isNoChange = (change: HomeChange): boolean =>
  parts.every((part) => Object.keys(change[part]).length === 0);

/** The change that takes a change back. */
export const reversed = (change: HomeChange): HomeChange =>
  mapParts((part) =>
    Object.fromEntries(
      Object.entries(change[part]).map(([key, { before, after }]) => [
        key,
        { before: after, after: before },
      ]),
    ),
  );

/**
 * Makes a change to a plan that may have moved on: each entry changes only if
 * it's still as the change found it, so what somebody else has built there
 * since is left as they left it. Gives back the same plan when nothing was.
 */
export const applied = (home: HomePlan, change: HomeChange): HomePlan => {
  const contents = partsOf(home);
  const next = Object.fromEntries(
    parts.map((part) => {
      const now = contents[part];
      const due = Object.entries(change[part]).filter(([key, { before }]) =>
        sameData(now[key], before),
      );

      if (due.length === 0) {
        return [part, now];
      }

      const changed = new Map(Object.entries(now));

      for (const [key, { after }] of due) {
        if (after === undefined) {
          changed.delete(key);
        } else {
          changed.set(key, after);
        }
      }

      return [part, Object.fromEntries(changed)];
    }),
  ) as Record<Part, Contents>;

  if (parts.every((part) => next[part] === contents[part])) {
    return home;
  }

  const { land, blocks, paths, nodes, walls, openings } = next;

  return {
    town: { land, blocks, paths } as HomePlan["town"],
    drawn: { ...home.drawn, nodes, walls, openings } as HomePlan["drawn"],
  };
};
