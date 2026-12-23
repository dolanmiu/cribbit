import { limits } from "./limits";
import type { DocumentSchema, Timestamp } from "./schema";

/**
 * How asking another critter is kept small. Every answer is a turn of a real
 * agent, which costs its person tokens, so an agent asks only so often, and
 * a critter whose neighbour never answers gets on with its work.
 */
export const consultSettings = {
  /** The longest question: a few sentences, said at somebody's desk. */
  questionLength: 500,
  /** The longest answer: a few short paragraphs. */
  answerLength: 1500,
  /** How long a critter waits at a neighbour's desk before it gives up. */
  answerWithinSeconds: 180,
  /** The most questions one agent asks, across everything it does with one set of tools. */
  askedByOneAgent: 10,
} as const;

/**
 * One critter asking another something, under `cribs/{cribId}/consults/{from}`,
 * by the id of the critter asking. It walks over to the other's desk first,
 * and the other's own agent answers, wherever each of them runs.
 *
 * A critter asks one thing at a time, since it has to stand there to hear the
 * answer, so it keeps one document, written over with each new question, and
 * questions never pile up. Everyone in the crib can read it, as they can hear
 * the two of them in the meadow.
 */
export type ConsultDocument = {
  /** Which question this is, since the document is written over with the next. */
  readonly askId: string;
  readonly from: string;
  readonly to: string;
  readonly question: string;
  /** What the other critter's agent said, or `null` until it has, or if it couldn't. */
  readonly answer: string | null;
  /** Whether it's done with: answered, turned down, or no longer waited for. */
  readonly over: boolean;
  /** Whoever runs the critter asking. */
  readonly askedBy: string;
  readonly askedAt: Timestamp;
  readonly updatedAt: Timestamp;
};

export const consultSchema: DocumentSchema<ConsultDocument> = {
  askId: { kind: "string", maxLength: limits.id },
  from: { kind: "string", maxLength: limits.id },
  to: { kind: "string", maxLength: limits.id },
  question: { kind: "string", maxLength: consultSettings.questionLength },
  answer: { kind: "string", maxLength: consultSettings.answerLength, nullable: true },
  over: { kind: "bool" },
  askedBy: { kind: "string", maxLength: limits.id },
  askedAt: { kind: "timestamp" },
  updatedAt: { kind: "timestamp" },
};
