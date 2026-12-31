import { cutTo, isWaitedOn, type StoredConsult, type StoredCritter } from "@punktown/crib";

import type { Speech } from "../chats/speech";

/** How long an answer stays up over whoever gave it, so there's time to read it. */
export const answerLingerMs = 15_000;

/** The most of a question or an answer a bubble holds; the critter's card has the whole of it. */
const bubbleLength = 160;

const inBubble = (words: string): string => cutTo(words.replace(/\s+/gu, " ").trim(), bubbleLength);

/**
 * What critters are asking each other at `nowMs`, and over whose head: the
 * question over whoever walked over with it and a thought over whoever's
 * agent is answering, then the answer in their place for a moment. A question
 * that came to nothing says nothing here, since the critter that asked says why.
 */
export const consultSpeech = (consults: readonly StoredConsult[], nowMs: number): Speech[] =>
  consults.flatMap((consult): Speech[] => {
    const { from, to, question, answer, updatedAtMs } = consult;

    if (isWaitedOn(consult, nowMs)) {
      return [
        { critterId: from, words: inBubble(question) },
        { critterId: to, words: null },
      ];
    }

    return answer !== null && nowMs - updatedAtMs < answerLingerMs
      ? [{ critterId: to, words: inBubble(answer) }]
      : [];
  });

/** Whether a critter stands at another's desk: on an errand, but to no piece or yard fitting. */
const isVisiting = ({ errand, workingAt }: Pick<StoredCritter, "errand" | "workingAt">): boolean =>
  errand !== null && errand.yard === null && workingAt === null;

/**
 * Who is at whose desk with a question at `nowMs`: the critter asking, by the
 * one asked. A visitor that has its answer counts until it walks off, so
 * nobody turns their back on it with the words still over their head.
 */
export const visitorsAt = (
  consults: readonly StoredConsult[],
  critters: readonly Pick<StoredCritter, "id" | "errand" | "workingAt">[],
  nowMs: number,
): ReadonlyMap<string, string> => {
  const visiting = new Set(critters.filter(isVisiting).map(({ id }) => id));

  return new Map(
    consults
      .filter(
        (consult) =>
          isWaitedOn(consult, nowMs) ||
          (visiting.has(consult.from) && nowMs - consult.updatedAtMs < answerLingerMs),
      )
      .map(({ from, to }) => [to, from]),
  );
};
