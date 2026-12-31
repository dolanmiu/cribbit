import { delegationSettings } from "@punktown/models";

import type { TaskWrites } from "../firestore";
import type { Household, HouseholdStore } from "../firestore/householdStore";
import { teamOf } from "../hires/hires";
import { isDeepest, jobsAbove } from "../runner/parts";
import { isLive } from "../runner/runnerDuties";
import type { QueuedTask } from "../runningCrib";
import type { CritterGoes } from "./pieceKeeping";

/** Who the delegating tools act for, and where they share its work out. */
export type DelegateToolsContext = CritterGoes & {
  readonly cribId: string;
  /** The critter whose agent is using them, which the parts report to. */
  readonly critterId: string;
  /** Whoever runs it, who the writes are made as. */
  readonly uid: string;
  readonly household: Pick<HouseholdStore, "read">;
  readonly tasks: Pick<TaskWrites, "queue" | "review" | "tell" | "withdraw" | "askToStop">;
  readonly newId: () => string;
};

/** Whether a part is in its agent's hands. */
export const isUnderWay = ({ state }: QueuedTask): boolean =>
  state === "active" || state === "blocked";

/** Whether a part has come in, done or not. */
export const isOver = ({ state }: QueuedTask): boolean => state === "done" || state === "failed";

/** The job this critter's agent is at, which is what it shares out. */
export const jobInHand = ({ tasks }: Household, critterId: string): QueuedTask | null =>
  tasks.find((task) => task.critterId === critterId && isUnderWay(task)) ?? null;

/** What a critter is called, for a sentence about it. */
export const nameOf = ({ critters }: Household, critterId: string | null): string =>
  critters.find(({ id }) => id === critterId)?.name ?? "That critter";

/** What an agent with nothing of its own to share out hears. */
export const noJob = "You've no task under way, so there's nothing of yours to share out.";

/** Why the job in hand can't be split any further, in a sentence, or `null` when it can. */
export const fullProblem = (job: QueuedTask, { tasks }: Household): string | null =>
  tasks.filter(({ partOf }) => partOf === job.id).length >= delegationSettings.mostParts
    ? `This job has had ${delegationSettings.mostParts} parts already, the most one can: finish it with what you have, and say what's left.`
    : null;

/**
 * Why the critter's agent can't give `hired` a part of `job`, in a sentence,
 * or `null` when it can: work goes only down the web of who works for whom,
 * only so far, and never round to a critter already waiting on it.
 */
export const partProblem = (
  job: QueuedTask,
  hired: string,
  household: Household,
): string | null => {
  const name = nameOf(household, hired);

  if (!teamOf(household.hires, job.critterId ?? "").some((hire) => hire.hired === hired)) {
    return `${name} doesn't work for you. Offer it a job with offer_job first, or give the part to someone who does.`;
  }

  if (isDeepest(job, household)) {
    return `This work has been handed down ${delegationSettings.deepest} times already, as far as work goes: do it yourself.`;
  }

  return jobsAbove(job, household).some(({ critterId }) => critterId === hired)
    ? `${name} is waiting for this very work, so it can't do a part of it.`
    : fullProblem(job, household);
};

/** What's said of a part whose critter nobody's computer runs just now, which waits until one does. */
export const asleepNote = (household: Household, critterId: string): string => {
  const runner = household.runners.find(({ id }) => id === household.holders.get(critterId));

  return runner !== undefined && isLive(runner, Date.now())
    ? ""
    : ` ${nameOf(household, critterId)} is asleep, since the computer that runs it is off, so it starts on this when that's back on.`;
};

/** The job in hand, and the part of this critter's work that `taskId` names, or why there's none. */
export const partCalled = async (
  { household, cribId, critterId }: DelegateToolsContext,
  taskId: string,
): Promise<
  string | { readonly read: Household; readonly job: QueuedTask; readonly part: QueuedTask }
> => {
  const read = await household.read(cribId);
  const job = jobInHand(read, critterId);
  const part = read.tasks.find(
    ({ id, partOf, queuedBy }) => id === taskId && partOf !== null && queuedBy === critterId,
  );

  return job === null
    ? noJob
    : part === undefined
      ? `You've given out no part with the id ${taskId}: name it by the task_id you were given.`
      : { read, job, part };
};
