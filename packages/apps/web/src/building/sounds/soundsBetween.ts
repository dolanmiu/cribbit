import { blockOf, type HomePlan } from "@punktown/crib/ground";

import type { BuildSound } from "./buildSounds";

/** The most that's heard of any one change, so a whole street coming back at once isn't a din. */
const mostHeard = 5;

/** The keys `after` has that `before` hasn't, or has something else at. */
const fresh = (
  before: Readonly<Record<string, unknown>>,
  after: Readonly<Record<string, unknown>>,
): string[] => {
  return before === after ? [] : Object.keys(after).filter((key) => before[key] !== after[key]);
};

/** What a change to what's built sounds like: something for each block, path and bit of land that's come or gone. */
export const soundsBetween = (before: HomePlan, after: HomePlan): BuildSound[] => {
  const [was, is] = [before.town, after.town];
  const come: BuildSound[] = [
    ...fresh(was.land, is.land).map(() => ({ kind: "land" }) as const),
    ...fresh(was.blocks, is.blocks).map(
      (id) => ({ kind: "block", storey: blockOf(id).storey }) as const,
    ),
    ...fresh(was.paths, is.paths).map(() => ({ kind: "path" }) as const),
  ];
  const isLess = (["land", "blocks", "paths"] as const).some(
    (part) => Object.keys(is[part]).length < Object.keys(was[part]).length,
  );

  // A path makes way for the house built over it, which is all that's heard.
  return come.length > 0
    ? come.slice(0, mostHeard)
    : isLess || before.drawn !== after.drawn
      ? [{ kind: "gone" }]
      : [];
};
