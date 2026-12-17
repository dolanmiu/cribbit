import type { QueuedTask, RunningCrib } from "../runningCrib";
import { mergeRefused } from "./worktrees/mergePullRequest";

/**
 * Merges the pull request a task's accepted work was delivered in, from this
 * computer, which opened it, and says what came of it in a line.
 */
export type MergeWork = (task: { readonly id: string; readonly title: string }) => Promise<string>;

/** What a runner with no way to merge answers. */
const cantMerge =
  "Only a terminal or the desktop app merges a task's pull request, on the computer that opened it.";

/** What's answered when the crib stopped merging between the work's acceptance and its turn. */
const stoppedMerging = "The crib no longer merges accepted work, so its pull request is left open.";

/**
 * Answering asks to merge the pull requests of a critter's accepted work.
 * Merging changes nothing where the critter works, so its work carries on
 * meanwhile. Merges are made one at a time, and each ask is answered once,
 * even if the answer's write is slow to show.
 */
export const createMerging = (options: {
  readonly critterId: string;
  readonly merge: MergeWork | undefined;
  /** Says what came of the ask to merge `task`'s pull request. */
  readonly answer: (task: QueuedTask, said: string) => void;
}) => {
  const answered = new Set<string>();
  let merging: Promise<void> = Promise.resolve();
  let mergeOnAccept = false;

  return {
    /** Takes up each ask to merge in `crib` not yet taken up, after those before it. */
    look: (crib: RunningCrib): void => {
      mergeOnAccept = crib.mergeOnAccept;

      for (const task of crib.tasks) {
        const key = `${task.id}@${task.merge?.atMs ?? 0}`;

        if (
          task.critterId !== options.critterId ||
          task.merge === null ||
          task.merge.said !== null ||
          answered.has(key)
        ) {
          continue;
        }

        answered.add(key);
        const merge = options.merge;
        const said = (): Promise<string> =>
          !mergeOnAccept
            ? Promise.resolve(stoppedMerging)
            : (merge?.(task) ?? Promise.resolve(cantMerge)).catch(mergeRefused);

        merging = merging.then(async () => options.answer(task, await said()));
      }
    },
  };
};
