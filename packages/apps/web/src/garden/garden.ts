import type { QueuedTask } from "@cribbit/crib";
import type { StoredKeepsake } from "@cribbit/crib/firestore";

import type { Vec2 } from "../building/geometry/vec2";

/**
 * The raised bed beyond the work yard where finished work blooms. It lies off
 * the lot and the ground critters walk, so nothing is built or walked through
 * it, and in view of the camera's first look at the meadow.
 */
export const gardenBed = { minX: 8.4, maxX: 9.6, minZ: -1.8, maxZ: 1.8 } as const;

const columns = 3;
const rows = 8;

/** How long a flower blooms after its task is done, so a busy week reads as a fuller bed. */
export const bloomDays = 7;

const dayMs = 24 * 60 * 60_000;

/** How far a flower strays from the middle of its patch, so the bed looks sown by hand. */
const stray = 0.08;

/** The petal colours flowers take, from the meadow's own. */
const petalColours = ["#e98f9a", "#f1c96e", "#c992bd", "#8dbcc0"] as const;

/** A finished task in bloom, and what its agent left of the work. */
export type Flower = {
  readonly taskId: string;
  readonly title: string;
  readonly critterId: string;
  readonly finishedAtMs: number;
  readonly at: Vec2;
  readonly petals: string;
  readonly keepsakes: readonly StoredKeepsake[];
};

/** A small, stable number for an id, so a flower's patch and colour never change between players. */
const idHash = (id: string): number => {
  let hash = 2166136261;

  for (const letter of id) {
    hash = Math.imul(hash ^ letter.charCodeAt(0), 16777619);
  }

  return hash >>> 0;
};

/** The middle of every patch in the bed, row by row. */
const patches: readonly Vec2[] = Array.from({ length: columns * rows }, (_, patch) => ({
  x: gardenBed.minX + ((patch % columns) + 0.5) * ((gardenBed.maxX - gardenBed.minX) / columns),
  z:
    gardenBed.minZ +
    (Math.floor(patch / columns) + 0.5) * ((gardenBed.maxZ - gardenBed.minZ) / rows),
}));

/** The most flowers the bed holds at once: one to a patch. */
export const mostFlowers = patches.length;

const byFinish = (a: QueuedTask, b: QueuedTask): number => {
  return a.updatedAtMs - b.updatedAtMs || (a.id < b.id ? -1 : 1);
};

/**
 * The flowers in bloom at `nowMs`: one for each task done in the last
 * `bloomDays`, newest kept when there are more than the bed holds, each with
 * the keepsakes its agent left. A flower takes the patch its task's id points
 * to, or the next free one, older flowers choosing first, so a flower stays
 * put as new ones come up around it, and every player sees the same bed.
 */
export const gardenFlowers = (
  tasks: readonly QueuedTask[],
  keepsakes: readonly StoredKeepsake[],
  nowMs: number,
): Flower[] => {
  const blooming = tasks
    .filter(
      (task) =>
        task.state === "done" &&
        task.critterId !== null &&
        nowMs - task.updatedAtMs < bloomDays * dayMs,
    )
    .sort((a, b) => byFinish(b, a))
    .slice(0, mostFlowers)
    .sort(byFinish);
  const taken = new Set<number>();

  return blooming.map((task) => {
    const hash = idHash(task.id);
    let patch = hash % patches.length;

    while (taken.has(patch)) {
      patch = (patch + 1) % patches.length;
    }
    taken.add(patch);

    const middle = patches[patch];
    const angle = ((hash >>> 8) % 360) * (Math.PI / 180);

    return {
      taskId: task.id,
      title: task.title,
      critterId: task.critterId ?? "",
      finishedAtMs: task.updatedAtMs,
      at: { x: middle.x + Math.cos(angle) * stray, z: middle.z + Math.sin(angle) * stray },
      petals: petalColours[(hash >>> 4) % petalColours.length],
      keepsakes: keepsakes.filter(({ taskId }) => taskId === task.id),
    };
  });
};
