import { type TallyKind, treasureFinds, type TreasureKind } from "@punktown/models";

/** Each tally's count in words, for one and for more. */
const tallyWords: Readonly<Record<TallyKind, readonly [string, string]>> = {
  done: ["task done", "tasks done"],
  lookedOver: ["piece of work looked over", "pieces of work looked over"],
};

/** A count of one of the crib's tallies, in words, such as "10 tasks done". */
export const tallied = (kind: TallyKind, count: number): string => {
  const [one, many] = tallyWords[kind];

  return `${count} ${count === 1 ? one : many}`;
};

/** What turns a treasure up, in words, such as "10 tasks done". */
export const milestoneOf = (kind: TreasureKind): string => {
  const { tally, reach } = treasureFinds[kind];

  return tallied(tally, reach);
};
