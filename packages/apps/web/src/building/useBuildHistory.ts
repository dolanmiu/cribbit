import { useCallback, useRef, useState } from "react";

import type { HomePlan } from "@punktown/crib/ground";

import { type BuildHistory, emptyHistory, recorded, redone, undone } from "./buildHistory";
import { applied, type HomeChange, reversed } from "./homeChange";

/** Undo and redo for a player's own building, as the tray and keys drive them. */
export type BuildHistoryControls = {
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly undo: () => void;
  readonly redo: () => void;
  /** Why the last undo or redo didn't go ahead, until the next change. */
  readonly notice: string | null;
  /** Keeps a stroke the stored plan took, so it can be undone. */
  readonly record: (change: HomeChange) => void;
  /** Lets the notice go, once the player gets on with something else. */
  readonly dismiss: () => void;
};

/** How undoing and redoing reach the plan. */
export type BuildHistoryAccess = {
  /** Makes a change to the stored plan wherever nobody has built since, and says whether any of it was made. */
  readonly restore: (change: HomeChange) => Promise<boolean>;
  /** Shows a plan at once, before the stored plan comes back with it. */
  readonly show: (home: HomePlan) => void;
  /** The plan as last stored, to go back to when a change doesn't go through. */
  readonly stored: () => HomePlan;
};

const steps = {
  undo: {
    next: ({ undo }: BuildHistory) => {
      const change = undo.at(-1);

      return change === undefined ? undefined : reversed(change);
    },
    after: undone,
    refused: "Someone else has built there since, so that can't be undone",
  },
  redo: {
    next: ({ redo }: BuildHistory) => redo.at(-1),
    after: redone,
    refused: "Someone else has built there since, so that can't be done again",
  },
} as const;

/**
 * A player's own building history. The plan is shared, so undo puts back only
 * what their own stroke changed, and only where nobody has built since. One
 * that's been wholly built over is dropped, and the ones before it still stand.
 */
export const useBuildHistory = ({
  restore,
  show,
  stored,
}: BuildHistoryAccess): BuildHistoryControls => {
  const [history, setHistory] = useState<BuildHistory>(emptyHistory);
  const [notice, setNotice] = useState<string | null>(null);
  const busy = useRef(false);

  const step = (direction: keyof typeof steps) => {
    const { next, after, refused } = steps[direction];
    const change = next(history);

    if (change === undefined || busy.current) {
      return;
    }

    busy.current = true;
    show(applied(stored(), change));
    restore(change)
      .then((done) => {
        setHistory((current) =>
          done ? after(current) : { ...current, [direction]: current[direction].slice(0, -1) },
        );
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

  const record = useCallback((change: HomeChange) => {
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
