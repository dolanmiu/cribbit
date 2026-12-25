import { firstTryOf } from "../runner/pickingUp";
import type { QueuedTask, RunningCrib } from "../runningCrib";
import { type Post, postFor } from "./post";
import type { TaskRunnerOptions } from "./taskRunnerOptions";
import type { Workplace } from "./workplace";

/**
 * Where a critter does `task`, and as whom, or `null` for its checkout with
 * its agent as it comes. Every try at some work is done where the first was,
 * and so is a job taken up again once its parts are in.
 */
export const taskPlace = (
  {
    critterId,
    runner,
    cwd,
    brief,
    emptyFolder,
    workplace,
  }: Pick<
    TaskRunnerOptions,
    "critterId" | "runner" | "cwd" | "brief" | "emptyFolder" | "workplace"
  >,
  task: QueuedTask,
  crib: RunningCrib,
  note: (line: string) => void,
): Promise<Workplace | Post> | null => {
  const atComputer = () => workplace?.(firstTryOf(task, crib)) ?? null;

  return brief === undefined || emptyFolder === undefined
    ? atComputer()
    : postFor({
        brief,
        name: crib.critters.find(({ id }) => id === critterId)?.name ?? "a critter",
        uid: runner.uid,
        emptyFolder,
        atComputer: async () => (await atComputer()) ?? { cwd, brief: "", leave: async () => null },
        note,
      });
};
