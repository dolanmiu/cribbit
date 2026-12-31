import type { QueuedTask } from "@punktown/crib";
import { standAt, type Target, type Yard } from "@punktown/crib/ground";

import { lingerFor } from "../walking/poses";

/**
 * Somewhere a critter calls on the way to where its status sends it: the
 * task board to take down the card for a task it is starting, or the out-tray
 * to hand in one it has finished, well or badly.
 */
export type Stop = { readonly kind: "board" } | { readonly kind: "tray"; readonly ok: boolean };

/**
 * The calls one critter makes on its way. A new trip has a new id, so a
 * critter sets out on it even when it ends where the last one did, as when
 * it hands in one task and takes up the next without leaving its desk's row.
 */
export type Trip = {
  readonly id: number;
  readonly stops: readonly Stop[];
};

const underWay = new Set<QueuedTask["state"]>(["active", "blocked"]);
const over = new Set<QueuedTask["state"]>(["done", "failed"]);

/**
 * The stops each critter makes because its tasks moved on between two looks
 * at the queue: the tray for a task that has just ended, then the board for
 * one that has just begun. A critter whose agent finishes one task and starts
 * the next in the same moment does both, in that order.
 *
 * Moments like these are seen, not stored, so they show for whoever is
 * watching as the task moves along; anyone who opens the meadow later just
 * sees the critter where its status puts it.
 */
export const stopsAfter = (
  before: readonly QueuedTask[],
  after: readonly QueuedTask[],
): ReadonlyMap<string, readonly Stop[]> => {
  const was = new Map(before.map((task) => [task.id, task.state]));
  const stops = new Map<string, Stop[]>();
  const add = (critterId: string, stop: Stop): void => {
    stops.set(critterId, [...(stops.get(critterId) ?? []), stop]);
  };
  const ended = after.filter(
    ({ id, state }) => over.has(state) && underWay.has(was.get(id) ?? "queued"),
  );
  const begun = after.filter(
    ({ id, state }) => state === "active" && (was.get(id) === "queued" || !was.has(id)),
  );

  for (const task of ended) {
    if (
      task.critterId !== null &&
      !stops.get(task.critterId)?.some(({ kind }) => kind === "tray")
    ) {
      add(task.critterId, { kind: "tray", ok: task.state === "done" });
    }
  }

  for (const task of begun) {
    if (task.critterId !== null) {
      add(task.critterId, { kind: "board" });
    }
  }

  return stops;
};

/**
 * Where the critter in `slot` goes for a stop, and what it does there: takes
 * its card down at the board, or hands its work in at the tray, with a cheer
 * if it went well and a slump if it didn't. `null` when there's no land to
 * have a board or a tray on, and so nowhere to stop.
 */
export const stopTarget = (
  stop: Stop,
  slot: number,
  { taskBoard, outTray }: Pick<Yard, "taskBoard" | "outTray">,
): Target | null => {
  if (stop.kind === "board") {
    return taskBoard === null
      ? null
      : {
          spot: standAt(taskBoard, slot),
          facing: taskBoard.standFacing,
          linger: lingerFor.board,
          pose: "board",
        };
  }

  const pose = stop.ok ? "cheer" : "slump";

  return outTray === null
    ? null
    : {
        spot: standAt(outTray, slot),
        facing: outTray.standFacing,
        linger: lingerFor[pose],
        pose,
      };
};
