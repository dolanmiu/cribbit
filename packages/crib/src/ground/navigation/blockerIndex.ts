import { segmentCrossing } from "../geometry/crossings";
import type { Vec2 } from "../geometry/vec2";
import type { NavBlocker } from "./navBlockers";

/** The side of a bucket, in world units: a few navigation cells, so a step looks in one or two. */
const bucketSize = 1;

/**
 * The blockers sorted into square buckets by where they lie, so checking a
 * short step only looks at the few nearby rather than every wall and fixture
 * in the meadow. Path-finding checks many thousands of steps, and the whole
 * meadow holds hundreds of blockers.
 */
export type BlockerIndex = ReadonlyMap<string, readonly NavBlocker[]>;

const bucketOf = (value: number): number => Math.floor(value / bucketSize);

/** Every bucket the box from `a` to `b` touches. */
const bucketsUnder = (a: Vec2, b: Vec2): string[] => {
  const keys: string[] = [];

  for (let col = bucketOf(Math.min(a.x, b.x)); col <= bucketOf(Math.max(a.x, b.x)); col += 1) {
    for (let row = bucketOf(Math.min(a.z, b.z)); row <= bucketOf(Math.max(a.z, b.z)); row += 1) {
      keys.push(`${col},${row}`);
    }
  }

  return keys;
};

/** Sorts `blockers` into buckets once, for every step a search checks. */
export const indexBlockers = (blockers: readonly NavBlocker[]): BlockerIndex => {
  const buckets = new Map<string, NavBlocker[]>();

  for (const blocker of blockers) {
    for (const key of bucketsUnder(blocker.from, blocker.to)) {
      const bucket = buckets.get(key);

      if (bucket === undefined) {
        buckets.set(key, [blocker]);
      } else {
        bucket.push(blocker);
      }
    }
  }

  return buckets;
};

/** Whether walking straight from `a` to `b` would pass through anything in `index`. */
export const isStepBlockedIn = (index: BlockerIndex, a: Vec2, b: Vec2): boolean => {
  return bucketsUnder(a, b).some((key) =>
    (index.get(key) ?? []).some(
      (blocker) => segmentCrossing(a, b, blocker.from, blocker.to) !== null,
    ),
  );
};
