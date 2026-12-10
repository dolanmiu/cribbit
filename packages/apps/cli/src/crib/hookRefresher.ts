import {
  type Boards,
  boardsDue,
  hooksDue,
  nextOrder,
  type RunningCrib,
  type Sheet,
  sheetsDue,
} from "@cribbit/crib";
import type {
  BoardStore,
  Furnishings,
  FurnishingsStore,
  SheetStore,
  TaskWrites,
} from "@cribbit/crib/firestore";

/** Everything the refresher reaches outside itself, so tests can stand in for each. */
export type HookRefresherOptions = {
  readonly cribId: string;
  /** The checkout's critter, whose agent looks up the hooks it wired. */
  readonly critterId: string;
  /** Whoever the terminal is signed in as, who queues the tasks. */
  readonly uid: string;
  /** This terminal's runner, which asks only while it holds the critter. */
  readonly runnerId: string;
  readonly watch: FurnishingsStore["watch"];
  readonly watchBoards: BoardStore["watch"];
  readonly watchSheets: SheetStore["watch"];
  readonly queue: TaskWrites["queue"];
  readonly newId: () => string;
  readonly now: () => number;
  /** How often to see whether a hook's time has come, since time passing writes nothing. */
  readonly lookEveryMs: number;
  readonly onError: (error: unknown) => void;
};

export type HookRefresher = {
  /** Looks at the crib as it now stands, queuing any refresh that has come due. */
  readonly look: (crib: RunningCrib) => void;
  readonly stop: () => void;
};

/**
 * Keeps the hooks the checkout's critter wired up, and the boards and notes
 * it copies from where they're kept, current for as long as the terminal runs: when
 * one is due to be looked up or copied again, it queues its agent a task to
 * do so, which goes through the queue like any other and shows on
 * the board. Each refresh is an agent's turn, which costs tokens, so a hook
 * is asked for at most once every `everyMinutes` (at least an hour), and the
 * terminal can be run with `--no-refresh` to ask for none.
 */
export const startHookRefresher = (options: HookRefresherOptions): HookRefresher => {
  const { cribId, critterId, uid, runnerId, now } = options;
  const lastAsked = new Map<string, number>();
  let furnishings: Furnishings | null = null;
  // A crib's boards are heard from after its furniture; until then, nothing is copied.
  let boards: Boards = { layouts: [], cards: [] };
  let sheets: readonly Sheet[] = [];
  let crib: RunningCrib | null = null;

  const check = (): void => {
    // Only the runner holding the critter asks, so two terminals open in one
    // checkout never both queue the same refresh.
    if (
      furnishings === null ||
      crib === null ||
      crib.critters.find(({ id }) => id === critterId)?.runner !== runnerId
    ) {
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
  const listeners = [
    options.watch(
      cribId,
      (next) => {
        furnishings = next;
        check();
      },
      options.onError,
    ),
    options.watchBoards(
      cribId,
      (next) => {
        boards = next;
        check();
      },
      options.onError,
    ),
    options.watchSheets(
      cribId,
      (next) => {
        sheets = next;
        check();
      },
      options.onError,
    ),
  ];
  const timer = setInterval(check, options.lookEveryMs);

  return {
    look: (next) => {
      crib = next;
      check();
    },
    stop: () => {
      clearInterval(timer);
      listeners.forEach((stop) => stop());
    },
  };
};
