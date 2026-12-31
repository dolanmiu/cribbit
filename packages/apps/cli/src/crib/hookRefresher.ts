import type { Boards, RunningCrib, Sheet } from "@punktown/crib";
import { createHookAsker, type HookAskerOptions } from "@punktown/crib/agents";
import type {
  BoardStore,
  Furnishings,
  FurnishingsStore,
  SheetStore,
} from "@punktown/crib/firestore";

/** Everything the refresher reaches outside itself, so tests can stand in for each. */
export type HookRefresherOptions = HookAskerOptions & {
  readonly watch: FurnishingsStore["watch"];
  readonly watchBoards: BoardStore["watch"];
  readonly watchSheets: SheetStore["watch"];
  /** How often to see whether a hook's time has come, since time passing writes nothing. */
  readonly lookEveryMs: number;
};

export type HookRefresher = {
  /** Looks at the crib as it now stands, queuing any refresh that has come due. */
  readonly look: (crib: RunningCrib) => void;
  readonly stop: () => void;
};

/**
 * Keeps the hooks the checkout's critter wired up, and the boards and notes
 * it copies from where they're kept, current for as long as the terminal
 * runs, as `createHookAsker` does for any runner, following the crib's
 * furniture, boards and notes itself. The terminal can be run with
 * `--no-refresh` to ask for none.
 */
export const startHookRefresher = (options: HookRefresherOptions): HookRefresher => {
  const ask = createHookAsker(options);
  let furnishings: Furnishings | null = null;
  // A crib's boards are heard from after its furniture; until then, nothing is copied.
  let boards: Boards = { layouts: [], cards: [] };
  let sheets: readonly Sheet[] = [];
  let crib: RunningCrib | null = null;

  const check = (): void => {
    if (furnishings !== null && crib !== null) {
      ask({ crib, furnishings, boards, sheets });
    }
  };
  const { cribId } = options;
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
