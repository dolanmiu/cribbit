import type { AgentQuestion } from "@punktown/models";

import type { RunningCrib } from "../runningCrib";
import { workToReview } from "./reviews";
import { isLive } from "./runnerDuties";

/**
 * The parts of a crib that say who is waiting on someone: which questions can
 * still be answered, and which finished work nobody has looked over yet.
 */
export type AskingCrib = Pick<RunningCrib, "critters" | "runners" | "tasks">;

/**
 * What a critter's agent is waiting on someone to allow, if anyone can still
 * answer it here: nobody has yet, and the runner that asked is still running,
 * so the answer reaches the agent. A question left behind by a terminal that
 * has gone quiet has nobody to pass the answer on.
 */
export const openQuestion = (
  crib: Pick<AskingCrib, "critters" | "runners">,
  critterId: string,
  nowMs: number,
): AgentQuestion | null => {
  const critter = crib.critters.find(({ id }) => id === critterId);
  const question = critter?.status === "blocked" ? critter.question : null;
  const runner = crib.runners.find(({ id }) => id === critter?.runner);

  return question?.answer === null && runner !== undefined && isLive(runner, nowMs)
    ? question
    : null;
};

/** One thing a critter waits on someone for, in the words a notification says it in. */
export type Waiting = {
  /**
   * Stays the same while the same thing waits, and differs for the next, so
   * whatever tells people can tell them once, and take it back once it's over.
   */
  readonly key: string;
  readonly critterId: string;
  /** Who waits, such as "Clover needs you". */
  readonly title: string;
  /** What for: what its agent wants to do, or the work to look over. */
  readonly body: string;
  /**
   * The question its agent asks, so wherever this is told can offer answers
   * to it, or `null` for work to look over.
   */
  readonly question: AgentQuestion | null;
};

const questionKind = "question:";

/**
 * Which critter's question a `Waiting` of one is, from its `key`, so an
 * answer given where it was told reaches the right one, even once whatever
 * told it has forgotten everything but the key.
 */
export const questionOfKey = (
  key: string,
): { readonly critterId: string; readonly questionId: string } | null => {
  const rest = key.startsWith(questionKind) ? key.slice(questionKind.length) : "";
  const split = rest.lastIndexOf(":");

  return split <= 0 || split === rest.length - 1
    ? null
    : { critterId: rest.slice(0, split), questionId: rest.slice(split + 1) };
};

/**
 * Everything critters are waiting on someone for: what their agents ask,
 * counting only questions an answer would still reach, and finished work
 * nobody has looked over. Away from the meadow, a notification or a count
 * says these, so they never ask for an answer nobody can give.
 */
export const waitingOn = (crib: AskingCrib, nowMs: number): readonly Waiting[] => {
  return crib.critters.flatMap(({ id: critterId, name }): Waiting[] => {
    const question = openQuestion(crib, critterId, nowMs);
    const asking: Waiting[] =
      question === null
        ? []
        : [
            {
              key: `${questionKind}${critterId}:${question.id}`,
              critterId,
              title: `${name} needs you`,
              body: question.action,
              question,
            },
          ];

    return [
      ...asking,
      ...workToReview(crib.tasks, critterId).map((task) => ({
        key: `review:${task.id}`,
        critterId,
        title: task.state === "done" ? `${name} finished` : `${name} didn't finish`,
        body: task.title,
        question: null,
      })),
    ];
  });
};

/**
 * How many critters are waiting on someone, for anything `waitingOn` says. A
 * count shown away from the meadow, such as on the extension's toolbar button.
 */
export const waitingCount = (crib: AskingCrib, nowMs: number): number => {
  return new Set(waitingOn(crib, nowMs).map(({ critterId }) => critterId)).size;
};
