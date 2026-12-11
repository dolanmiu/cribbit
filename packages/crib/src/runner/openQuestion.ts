import type { AgentQuestion } from "@cribbit/models";

import type { RunningCrib } from "../runningCrib";
import { isLive } from "./runnerDuties";

/** The parts of a crib that say which questions can still be answered. */
export type AskingCrib = Pick<RunningCrib, "critters" | "runners">;

/**
 * What a critter's agent is waiting on someone to allow, if anyone can still
 * answer it here: nobody has yet, and the runner that asked is still running,
 * so the answer reaches the agent. A question left behind by a terminal that
 * has gone quiet has nobody to pass the answer on.
 */
export const openQuestion = (
  crib: AskingCrib,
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

/**
 * How many critters are waiting on someone to answer them, counting only the
 * questions an answer would still reach, so a count shown away from the meadow,
 * such as on the extension's toolbar button, never asks for one nobody can give.
 */
export const waitingCount = (crib: AskingCrib, nowMs: number): number => {
  return crib.critters.filter(({ id }) => openQuestion(crib, id, nowMs) !== null).length;
};
