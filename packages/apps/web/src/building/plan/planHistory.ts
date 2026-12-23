import type { BuildPlan } from "@cribbit/crib/ground";

/** One building gesture as the stored plan took it: the plan just before, and just after. */
export type PlanChange = { readonly before: BuildPlan; readonly after: BuildPlan };

/**
 * A player's own gestures, to step back through and forward again. Only
 * their own: undo takes back what you did, never what someone else built.
 */
export type PlanHistory = {
  /** What can be undone, the latest last. */
  readonly undo: readonly PlanChange[];
  /** What was undone and can be done again, the latest undone last. */
  readonly redo: readonly PlanChange[];
};

/** How many gestures back a player can go. */
export const mostUndoable = 50;

export const emptyHistory: PlanHistory = { undo: [], redo: [] };

/** Whether two plain values hold the same data, as plans stored and read back do. */
const sameData = (a: unknown, b: unknown): boolean => {
  if (a === b) {
    return true;
  }

  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) {
    return false;
  }

  const aKeys = Object.keys(a);
  const bKeys = Object.keys(b);

  return (
    Array.isArray(a) === Array.isArray(b) &&
    aKeys.length === bKeys.length &&
    aKeys.every(
      (key) =>
        Object.hasOwn(b, key) &&
        sameData((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]),
    )
  );
};

/**
 * Whether two plans have the same things built. How far their ids have
 * counted doesn't matter: a plan put back keeps counting on from where the
 * stored one had got to, so it never hands out an id twice.
 */
export const samePlan = (a: BuildPlan, b: BuildPlan): boolean => {
  return (
    sameData(a.nodes, b.nodes) && sameData(a.walls, b.walls) && sameData(a.openings, b.openings)
  );
};

/** `wanted` built again over `stored`, with ids counting on from whichever got further. */
export const restoredOver = (wanted: BuildPlan, stored: BuildPlan): BuildPlan => {
  return { ...wanted, nextId: Math.max(wanted.nextId, stored.nextId) };
};

/**
 * The history once `change` is made: it can be undone, the oldest falls off
 * past `mostUndoable`, and nothing undone can be done again over it. A
 * gesture the stored plan turned down changed nothing, so there's nothing to
 * take back.
 */
export const recorded = (history: PlanHistory, change: PlanChange): PlanHistory => {
  return samePlan(change.before, change.after)
    ? history
    : { undo: [...history.undo, change].slice(-mostUndoable), redo: [] };
};

/** The history once its latest change is undone. */
export const undone = (history: PlanHistory): PlanHistory => {
  const change = history.undo.at(-1);

  return change === undefined
    ? history
    : { undo: history.undo.slice(0, -1), redo: [...history.redo, change] };
};

/** The history once its latest undone change is done again. */
export const redone = (history: PlanHistory): PlanHistory => {
  const change = history.redo.at(-1);

  return change === undefined
    ? history
    : { undo: [...history.undo, change], redo: history.redo.slice(0, -1) };
};
