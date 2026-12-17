import type { QueuedTask, RunningCrib } from "../runningCrib";

/**
 * Takes a finished task's changes back on this computer, as the place that
 * did the work keeps them, and says what came of it in a few lines.
 */
export type UndoWork = (task: { readonly id: string; readonly title: string }) => Promise<string>;

/** What a runner with no way to take work back answers. */
const cantUndo =
  "Only a terminal or the desktop app takes a task's changes back, on the computer that did the work.";

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

/**
 * Answering asks to take a critter's finished work back. An undo changes
 * files where the critter works, so while one runs its runner starts no
 * work, and it starts one only while no work is in hand. Each ask is
 * answered once, even if the answer's write is slow to show.
 */
export const createUndoing = (options: {
  readonly critterId: string;
  readonly undo: UndoWork | undefined;
  /** Says what came of the ask to undo `task`. */
  readonly answer: (task: QueuedTask, said: string) => void;
  /** Looks at the crib again once an undo is over, for the work it held back. */
  readonly again: () => void;
}) => {
  const answered = new Set<string>();
  let undoing = false;

  return {
    /**
     * Starts taking back work someone asked about in `crib`, if nothing is
     * being taken back already, and says whether an undo is under way.
     */
    busy: (crib: RunningCrib): boolean => {
      const asked = crib.tasks.find(
        ({ critterId, id, undo }) =>
          critterId === options.critterId &&
          undo !== null &&
          undo.said === null &&
          !answered.has(`${id}@${undo.atMs}`),
      );

      if (undoing || asked?.undo == null) {
        return undoing;
      }

      undoing = true;
      answered.add(`${asked.id}@${asked.undo.atMs}`);
      (options.undo?.(asked) ?? Promise.resolve(cantUndo))
        .catch((error: unknown) => `Its changes couldn't be taken back: ${messageOf(error)}`)
        .then((said) => options.answer(asked, said))
        .finally(() => {
          undoing = false;
          options.again();
        });

      return true;
    },
  };
};
