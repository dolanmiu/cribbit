import type { QueuedTask } from "@punktown/crib";
import type { StoredKeepsake } from "@punktown/crib/firestore";
import type { Vec2 } from "@punktown/crib/ground";

const columns = 4;
const rows = 4;

/** How much ground the bed takes up, about the middle of its plot. */
export const bedSize = { width: 1.12, depth: 1.12 } as const;

/** How long a flower blooms after its task is done, so a busy week reads as a fuller bed. */
export const bloomDays = 7;

const dayMs = 24 * 60 * 60_000;

/** How far a flower strays from the middle of its patch, so the bed looks sown by hand. */
const stray = 0.05;

/** The petal colours flowers take, from the meadow's own. */
const petalColours = ["#e98f9a", "#f1c96e", "#c992bd", "#8dbcc0"] as const;

/** A finished task in bloom, and what its agent left of the work. */
export type Flower = {
  readonly taskId: string;
  readonly title: string;
  readonly critterId: string;
  readonly finishedAtMs: number;
  /** Where it stands, from the middle of the bed. */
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

/** The middle of every patch, from the middle of the bed, row by row. */
const patches: readonly Vec2[] = Array.from({ length: columns * rows }, (_, patch) => ({
  x: (((patch % columns) + 0.5) / columns - 0.5) * bedSize.width,
  z: ((Math.floor(patch / columns) + 0.5) / rows - 0.5) * bedSize.depth,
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
