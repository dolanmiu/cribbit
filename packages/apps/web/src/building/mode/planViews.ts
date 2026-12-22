import type { Path } from "../geometry/polyline";
import type { Vec2 } from "../geometry/vec2";
import type { OpeningKind } from "../openings/openingKind";
import { type BuildPlan, openingsOn } from "../plan/buildPlan";
import { housesIn } from "../plan/houses";
import { findRooms, type Room } from "../plan/rooms";

/** Standing work is solid; a pending change is drawn as a tinted ghost. */
export type Tone = "solid" | "add" | "remove" | "blocked";

export type OpeningView = {
  readonly id: string;
  readonly kind: OpeningKind;
  readonly offset: number;
  readonly tone: Tone;
};

/** One wall as the scene should draw it, with its fittings in order along it. */
export type WallView = {
  readonly id: string;
  readonly path: Path;
  readonly tone: Tone;
  readonly openings: readonly OpeningView[];
  /** The house it's part of, which every wall joined to it shares and is painted by; `null` for one not built yet. */
  readonly house: string | null;
};

/** A round post at a joint, which closes the seam where walls meet at any angle. */
export type PostView = {
  readonly id: string;
  readonly at: Vec2;
  readonly tone: Tone;
  /** The house it's part of, as a wall's is. */
  readonly house: string | null;
};

/**
 * Everything the scene draws for the plan. `drafts` are walls still being drawn,
 * drawn like walls but never pointer targets. Rooms come largest first, so a room
 * drawn inside another is laid over it.
 */
export type PlanView = {
  readonly walls: readonly WallView[];
  readonly drafts: readonly WallView[];
  readonly posts: readonly PostView[];
  readonly rooms: readonly Room[];
};

/** The plan as built, with nothing pending. */
export const viewPlan = (plan: BuildPlan): PlanView => {
  const houses = housesIn(plan);

  return {
    walls: Object.values(plan.walls).map((wall) => ({
      id: wall.id,
      path: wall.path,
      tone: "solid",
      openings: openingsOn(plan, wall.id).map(({ id, kind, offset }) => ({
        id,
        kind,
        offset,
        tone: "solid",
      })),
      house: houses.get(wall.from) ?? null,
    })),
    drafts: [],
    posts: Object.values(plan.nodes).map((node) => ({
      id: node.id,
      at: node.at,
      tone: "solid",
      house: houses.get(node.id) ?? null,
    })),
    rooms: findRooms(plan).sort((a, b) => b.area - a.area),
  };
};
