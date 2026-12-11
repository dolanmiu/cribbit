import type { AgentQuestion } from "@cribbit/models";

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

/**
 * How many critters are waiting on someone: to answer what their agent asks,
 * counting only questions an answer would still reach, or to look over work
 * they finished. A count shown away from the meadow, such as on the
 * extension's toolbar button, so never asks for an answer nobody can give.
 */
export const waitingCount = (crib: AskingCrib, nowMs: number): number => {
  return crib.critters.filter(
    ({ id }) => openQuestion(crib, id, nowMs) !== null || workToReview(crib.tasks, id).length > 0,
  ).length;
};
