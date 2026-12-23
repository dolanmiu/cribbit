import { useCallback, useRef, useState } from "react";

import type { BuildPlan } from "@cribbit/crib/ground";

import {
  emptyHistory,
  type PlanChange,
  type PlanHistory,
  recorded,
  redone,
  undone,
} from "./plan/planHistory";

/** Undo and redo for a player's own building, as the tray and keys drive them. */
export type PlanHistoryControls = {
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly undo: () => void;
  readonly redo: () => void;
  /** Why the last undo or redo didn't go ahead, until the next change. */
  readonly notice: string | null;
  /** Keeps a gesture the stored plan took, so it can be undone. */
  readonly record: (change: PlanChange) => void;
  /** Lets the notice go, once the player gets on with something else. */
  readonly dismiss: () => void;
};

/** How undoing and redoing reach the plan. */
export type PlanHistoryAccess = {
  /** Puts `to` back in place of `from`, only while the stored plan is still `from`. */
  readonly restore: (from: BuildPlan, to: BuildPlan) => Promise<boolean>;
  /** Shows a plan at once, before the stored plan comes back with it. */
  readonly show: (plan: BuildPlan) => void;
  /** The plan as last stored, to go back to when a change doesn't go through. */
  readonly stored: () => BuildPlan;
};

type Direction = "undo" | "redo";

const steps: Readonly<
  Record<
    Direction,
    {
      readonly next: (history: PlanHistory) => PlanChange | undefined;
      readonly from: (change: PlanChange) => BuildPlan;
      readonly to: (change: PlanChange) => BuildPlan;
      readonly after: (history: PlanHistory) => PlanHistory;
      readonly refused: string;
    }
  >
> = {
  undo: {
    next: (history) => history.undo.at(-1),
    from: ({ after }) => after,
    to: ({ before }) => before,
    after: undone,
    refused: "Someone else has built since, so that can't be undone",
  },
  redo: {
    next: (history) => history.redo.at(-1),
    from: ({ before }) => before,
    to: ({ after }) => after,
    after: redone,
    refused: "Someone else has built since, so that can't be done again",
  },
};

/**
 * A player's own building history. The plan is shared, so undo puts back
 * what was there before their latest gesture only while nobody has built
 * over it since; if someone has, it says so and forgets what it held, since
 * every older gesture lies under the newer work too.
 */
export const usePlanHistory = ({
  restore,
  show,
  stored,
}: PlanHistoryAccess): PlanHistoryControls => {
  const [history, setHistory] = useState<PlanHistory>(emptyHistory);
  const [notice, setNotice] = useState<string | null>(null);
  const busy = useRef(false);

  const step = (direction: Direction) => {
    const { next, from, to, after, refused } = steps[direction];
    const change = next(history);

    if (change === undefined || busy.current) {
      return;
    }

    busy.current = true;
    show(to(change));
    restore(from(change), to(change))
      .then((done) => {
        setHistory(done ? after : emptyHistory);
        setNotice(done ? null : refused);

        if (!done) {
          show(stored());
        }
      })
      .catch(() => {
        show(stored());
        setNotice("That didn't go through. Try again");
      })
      .finally(() => {
        busy.current = false;
      });
  };

  const record = useCallback((change: PlanChange) => {
    setHistory((current) => recorded(current, change));
    setNotice(null);
  }, []);
  const dismiss = useCallback(() => setNotice(null), []);

  return {
    canUndo: history.undo.length > 0,
    canRedo: history.redo.length > 0,
    undo: () => step("undo"),
    redo: () => step("redo"),
    notice,
    record,
    dismiss,
  };
};
