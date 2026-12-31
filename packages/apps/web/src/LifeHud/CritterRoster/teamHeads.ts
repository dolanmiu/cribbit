import { everyoneUnder, managersOf, type StoredHire } from "@punktown/crib";

import type { Household } from "../../critters/critter";

/** The critters at the top of who works for whom, by id, with how many work under each. */
export type TeamHeads = ReadonlyMap<string, number>;

/**
 * Who heads a team: whoever has critters working for it and works for nobody
 * itself, so it's the one to give something big to. A hire can outlast a
 * critter that has left the crib, so only those between two still in it count,
 * or a team whose manager left would have nobody at its head.
 */
export const teamHeads = (household: Household, hires: readonly StoredHire[]): TeamHeads => {
  const ids = new Set(household.map(({ id }) => id));
  const here = hires.filter(({ manager, hired }) => ids.has(manager) && ids.has(hired));

  return new Map(
    household
      .filter(({ id }) => managersOf(here, id).length === 0)
      .map(({ id }) => [id, everyoneUnder(here, id).size] as const)
      .filter(([, under]) => under > 0),
  );
};

/**
 * The household with its heads in front, so they're in sight however many
 * critters there are. Each half keeps the household's own order, so nobody
 * moves about as work comes and goes.
 */
export const headsFirst = (household: Household, heads: TeamHeads): Household => {
  const [first, ...rest] = [...household].sort(
    (a, b) => Number(heads.has(b.id)) - Number(heads.has(a.id)),
  );

  return [first, ...rest];
};
