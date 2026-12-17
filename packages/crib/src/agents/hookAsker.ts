import type { Furnishings } from "../firestore/furnitureStore";
import type { TaskWrites } from "../firestore/taskWrites";
import type { Boards } from "../furniture/board";
import { boardsDue } from "../furniture/boardTasks";
import { hooksDue } from "../furniture/hookTasks";
import { type Sheet, sheetsDue } from "../furniture/sheets";
import { nextOrder } from "../runner/taskQueue";
import type { RunningCrib } from "../runningCrib";

/** What the asker looks at: the crib, and what its furniture, boards and notes hold. */
export type HookSources = {
  readonly crib: RunningCrib;
  readonly furnishings: Furnishings;
  readonly boards: Boards;
  readonly sheets: readonly Sheet[];
};

/** Everything the asker reaches outside itself, so tests can stand in for each. */
export type HookAskerOptions = {
  readonly cribId: string;
  /** The checkout's critter, whose agent looks up the hooks it wired. */
  readonly critterId: string;
  /** Whoever the runner is signed in as, who queues the tasks. */
  readonly uid: string;
  /** This runner, which asks only while it holds the critter. */
  readonly runnerId: string;
  readonly queue: TaskWrites["queue"];
  readonly newId: () => string;
  readonly now: () => number;
  readonly onError: (error: unknown) => void;
};

/**
 * Keeps the hooks a checkout's critter wired up, and the boards and notes it
 * copies from where they're kept, current, whichever runner runs it: each
 * look queues its agent a task for any that's due to be looked up or copied
 * again, which goes through the queue like any other and shows on the board.
 * Each refresh is an agent's turn, which costs tokens, so a hook is asked for
 * at most once every `everyMinutes` (at least an hour). Only the runner
 * holding the critter asks, so two runners on one checkout never both queue
 * the same refresh. Time passing writes nothing, so a runner looks now and
 * then as well as whenever the crib changes.
 */
export const createHookAsker = (options: HookAskerOptions): ((sources: HookSources) => void) => {
  const { cribId, critterId, uid, runnerId, now } = options;
  const lastAsked = new Map<string, number>();

  return ({ crib, furnishings, boards, sheets }) => {
    if (crib.critters.find(({ id }) => id === critterId)?.runner !== runnerId) {
      return;
    }

    const nowMs = now();
    const order = nextOrder(crib, critterId);
    const seen = {
      furniture: furnishings.furniture,
      tasks: crib.tasks,
      critterId,
      nowMs,
      lastAsked,
    };
    const due = [
      ...hooksDue({ ...seen, hooks: furnishings.hooks }),
      ...boardsDue({ ...seen, boards }),
      ...sheetsDue({ ...seen, sheets }),
    ];

    due.forEach(({ key, title }, index) => {
      lastAsked.set(key, nowMs);
      options
        .queue(cribId, {
          id: options.newId(),
          critterId,
          title,
          order: order + index,
          createdBy: uid,
        })
        .catch(options.onError);
    });
  };
};
