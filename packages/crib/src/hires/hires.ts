import { type HireAnswer, hireSettings } from "@punktown/models";

import type { StoredCritter } from "../runningCrib";

/** One critter working for another, or the offer of it, as every reader sees it. */
export type StoredHire = {
  /** Which offer this is, since the pair's next one takes its place. */
  readonly offerId: string;
  /** The critter handing out the work, and the one doing it. */
  readonly manager: string;
  readonly hired: string;
  /** What it does for its manager, in a line or two. */
  readonly job: string;
  /** What each side's agent said, or `null` until it has. */
  readonly managerAnswer: HireAnswer | null;
  readonly hiredAnswer: HireAnswer | null;
  /** When it was offered, by the server's clock (estimated until the server has stamped it). */
  readonly offeredAtMs: number;
};

/** The two sides of a hire, either of which can turn it down. */
export type HireSide = "manager" | "hired";

/** Where a hire stands: waiting on an answer, agreed by both, or turned down by either. */
export type HireStanding = "offered" | "hired" | "refused";

/** What `side` of a hire has said to it, or `null` until it has. */
export const answerOf = (hire: StoredHire, side: HireSide): HireAnswer | null =>
  side === "manager" ? hire.managerAnswer : hire.hiredAnswer;

/** Where a hire stands, worked out from what each side has said. */
export const hireStanding = (
  hire: Pick<StoredHire, "managerAnswer" | "hiredAnswer">,
): HireStanding => {
  const answers = [hire.managerAnswer, hire.hiredAnswer];

  return answers.some((answer) => answer?.agrees === false)
    ? "refused"
    : answers.every((answer) => answer !== null)
      ? "hired"
      : "offered";
};

const inForce = (hire: StoredHire): boolean => hireStanding(hire) === "hired";

const byOffer = (a: StoredHire, b: StoredHire): number => a.offeredAtMs - b.offeredAtMs;

/** Who works for `critterId`, the longest there first. */
export const teamOf = (hires: readonly StoredHire[], critterId: string): StoredHire[] =>
  hires.filter((hire) => hire.manager === critterId && inForce(hire)).sort(byOffer);

/** Who `critterId` works for, the longest first: a critter can have several managers. */
export const managersOf = (hires: readonly StoredHire[], critterId: string): StoredHire[] =>
  hires.filter((hire) => hire.hired === critterId && inForce(hire)).sort(byOffer);

/** Every critter that works for `critterId`, for one of those, and so on down. */
export const everyoneUnder = (
  hires: readonly StoredHire[],
  critterId: string,
): ReadonlySet<string> => {
  const under = new Set<string>();
  const add = (manager: string): void =>
    teamOf(hires, manager).forEach(({ hired }) => {
      if (!under.has(hired)) {
        under.add(hired);
        add(hired);
      }
    });

  add(critterId);

  return under;
};

/**
 * Why `manager` can't take `hired` on, in a sentence, or `null` when it can.
 * Work only ever goes down the web, so a critter can't manage anyone it works
 * for, however far up: the two would hand the same work back and forth.
 */
export const whyNotHire = (
  {
    critters,
    hires,
  }: {
    readonly critters: readonly Pick<StoredCritter, "id" | "name" | "home">[];
    readonly hires: readonly StoredHire[];
  },
  manager: string,
  hired: string,
): string | null => {
  const [boss, worker] = [manager, hired].map((id) => critters.find((each) => each.id === id));

  if (boss === undefined || worker === undefined) {
    return "One of them isn't in the crib any more.";
  }

  if (manager === hired) {
    return `${boss.name} can't work for itself.`;
  }

  const idle = [boss, worker].find(({ home }) => home === null);

  if (idle !== undefined) {
    return `${idle.name} has no agent, so it can't agree to anything.`;
  }

  const team = teamOf(hires, manager);

  if (team.some((hire) => hire.hired === hired)) {
    return `${worker.name} already works for ${boss.name}.`;
  }

  if (everyoneUnder(hires, hired).has(manager)) {
    return `${boss.name} works under ${worker.name}, so it can't manage it too.`;
  }

  return team.length >= hireSettings.mostHired
    ? `${boss.name} already manages ${hireSettings.mostHired} critters, the most one can.`
    : null;
};

/** The offers `critterId`'s agent has yet to answer, and as which side, whichever was made first ahead. */
export const offersFor = (
  hires: readonly StoredHire[],
  critterId: string,
): { readonly hire: StoredHire; readonly side: HireSide }[] =>
  hires
    .filter((hire) => hireStanding(hire) === "offered")
    .sort(byOffer)
    .flatMap((hire) =>
      (["manager", "hired"] as const)
        .filter((side) => hire[side] === critterId && answerOf(hire, side) === null)
        .map((side) => ({ hire, side })),
    );
