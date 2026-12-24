/** Where a speech bubble sits over its critter's head: over it, or leaning off to one side. */
export type Lean = "left" | "right" | "centre";

/** A point on screen, in pixels. */
export type ScreenPoint = { readonly x: number; readonly y: number };

/**
 * How near two heads come on screen, in pixels, before their bubbles lean
 * apart: across, as wide as a bubble gets, since each is centred on its head.
 */
const crowded = { across: 240, up: 60 } as const;

/**
 * Which way the bubble over `id`'s head leans, given every head with a
 * bubble. Two critters chatting sit side by side on the bench, so their
 * bubbles would cover each other: the one further left leans left and the
 * other right, each tail still pointing at its own critter. A bubble with
 * nobody near stays centred.
 */
export const bubbleLean = (id: string, heads: ReadonlyMap<string, ScreenPoint>): Lean => {
  const at = heads.get(id);

  if (at === undefined) {
    return "centre";
  }

  const near = [...heads].find(
    ([other, there]) =>
      other !== id &&
      Math.abs(there.x - at.x) < crowded.across &&
      Math.abs(there.y - at.y) < crowded.up,
  );

  if (near === undefined) {
    return "centre";
  }

  const [other, there] = near;

  return at.x < there.x || (at.x === there.x && id < other) ? "left" : "right";
};
