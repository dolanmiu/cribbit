import { limits } from "./limits";
import type { DocumentSchema, Timestamp } from "./schema";

/**
 * How taking critters on is kept in hand. Deciding is a turn of a real agent,
 * and a manager's agent reads its whole team with each task, so jobs are said
 * in a line or two and teams stay small enough to know.
 */
export const hireSettings = {
  /** The longest way of saying what a critter would do for its manager. */
  jobLength: 300,
  /** The longest reason a critter gives for taking a job or turning it down. */
  whyLength: 200,
  /** The most critters one critter manages. */
  mostHired: 12,
  /** How long a critter's agent has to make up its mind. */
  decideWithinSeconds: 120,
} as const;

/** What one side of a hire said to it. */
export type HireAnswer = {
  readonly agrees: boolean;
  /** Why, in its own words. */
  readonly why: string;
};

/**
 * One critter working for another, or the offer of it, under
 * `cribs/{cribId}/hires/{hireDocumentId}`. Both have to agree, each by its own
 * agent wherever that runs, so it holds an answer from each and nothing says
 * outright that a critter is hired: it is once both have agreed
 * (`hireStanding` in `@punktown/crib`).
 *
 * A pair keeps one document, written over with each new offer, so a critter
 * can't be hired twice by the same manager. It may have several managers, and
 * manage others itself, which makes the household a web rather than a tree.
 */
export type HireDocument = {
  /** Which offer this is, so an answer to an earlier one can't settle it. */
  readonly offerId: string;
  /** The critter that would hand out the work. */
  readonly manager: string;
  /** The critter that would do it. */
  readonly hired: string;
  /** What it would do for its manager, in a line or two. */
  readonly job: string;
  /** What the manager's agent said, or `null` until it has. */
  readonly managerAnswer: HireAnswer | null;
  /** What the other critter's agent said, or `null` until it has. */
  readonly hiredAnswer: HireAnswer | null;
  /** Whoever made the offer, or runs the critter that did. */
  readonly offeredBy: string;
  readonly offeredAt: Timestamp;
  readonly updatedAt: Timestamp;
};

/** The id of the one document two critters' hire is kept under. */
export const hireDocumentId = (manager: string, hired: string): string => `${manager}_${hired}`;

const answer = {
  kind: "shape",
  nullable: true,
  fields: {
    agrees: { kind: "bool" },
    why: { kind: "string", maxLength: hireSettings.whyLength },
  },
} as const;

export const hireSchema: DocumentSchema<HireDocument> = {
  offerId: { kind: "string", maxLength: limits.id },
  manager: { kind: "string", maxLength: limits.id },
  hired: { kind: "string", maxLength: limits.id },
  job: { kind: "string", maxLength: hireSettings.jobLength },
  managerAnswer: answer,
  hiredAnswer: answer,
  offeredBy: { kind: "string", maxLength: limits.id },
  offeredAt: { kind: "timestamp" },
  updatedAt: { kind: "timestamp" },
};
