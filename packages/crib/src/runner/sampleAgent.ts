import type { AgentQuestion } from "@punktown/models";

import type { RunningCrib, StoredCritter } from "../runningCrib";
import type { RunnerDuty } from "./runnerDuties";
import { statusChange } from "./taskQueue";

/**
 * What a sample critter waiting on you asks to do. A critter with no home has
 * no agent, so it never asks anything of its own; this stands in, so the one
 * the sample household shows waiting on you has something to answer.
 */
export const sampleAction = "Hand in the work it's waiting on you to look over";

/**
 * The question a sample critter waiting on you asks, under an id that stays
 * the same until it's asked, so asking twice writes the same thing.
 */
const sampleQuestion = (critter: StoredCritter): AgentQuestion => {
  return {
    id: `sample-${critter.id}`,
    action: sampleAction,
    detail: null,
    canOnce: true,
    canAlways: false,
    answer: null,
  };
};

/**
 * What the runner holding a critter with no home does in place of the agent
 * it hasn't got. One waiting on you with nothing asked asks the sample
 * question; once someone answers, it's done waiting. The answer itself moves
 * its task along, since nothing else would. A critter with a home has a real
 * agent, which asks and hears back for itself.
 */
export const sampleAgentDuties = (
  crib: RunningCrib,
  critter: StoredCritter,
  nowMs: number,
): RunnerDuty[] => {
  if (critter.home !== null || critter.status !== "blocked") {
    return [];
  }

  if (critter.question === null) {
    return [{ type: "ask", critterId: critter.id, question: sampleQuestion(critter) }];
  }

  const done =
    critter.question.answer === null ? null : statusChange(crib, critter.id, "complete", nowMs);

  return done === null ? [] : [{ type: "settle", change: done }];
};
