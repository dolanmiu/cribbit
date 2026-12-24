import { type HomeChange, isNoChange } from "./homeChange";

/**
 * A player's own strokes, to step back through and forward again. Only their
 * own: undo takes back what you did, never what someone else built.
 */
export type BuildHistory = {
  /** What can be undone, the latest last. */
  readonly undo: readonly HomeChange[];
  /** What was undone and can be done again, the latest undone last. */
  readonly redo: readonly HomeChange[];
};

/** How many strokes back a player can go. */
export const mostUndoable = 100;

export const emptyHistory: BuildHistory = { undo: [], redo: [] };

/**
 * The history once a stroke is made: it can be undone, the oldest falls off
 * past `mostUndoable`, and nothing undone can be done again over it. A stroke
 * the stored plan turned down changed nothing, so there's nothing to take back.
 */
export const recorded = (history: BuildHistory, change: HomeChange): BuildHistory => {
  return isNoChange(change)
    ? history
    : { undo: [...history.undo, change].slice(-mostUndoable), redo: [] };
};

/** The history once its latest stroke is undone. */
export const undone = ({ undo, redo }: BuildHistory): BuildHistory => {
  return { undo: undo.slice(0, -1), redo: [...redo, ...undo.slice(-1)] };
};

/** The history once its latest undone stroke is done again. */
export const redone = ({ undo, redo }: BuildHistory): BuildHistory => {
  return { undo: [...undo, ...redo.slice(-1)], redo: redo.slice(0, -1) };
};
