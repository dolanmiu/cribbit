import { isLive, type RunningCrib } from "@cribbit/crib";
import type { AgentQuestion } from "@cribbit/models";

/**
 * What a critter's agent is waiting on someone to allow, if anyone can still
 * answer it here: nobody has yet, and the runner that asked is still running,
 * so the answer reaches the agent. A question left behind by a terminal that
 * has gone quiet has nobody to pass the answer on.
 */
export const openQuestion = (
  crib: RunningCrib,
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
