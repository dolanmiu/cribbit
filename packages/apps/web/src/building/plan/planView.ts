import {
  type BuildPlan,
  type OpeningKind,
  openingsOn,
  type Path,
  type Vec2,
} from "@punktown/crib/ground";

import { housesIn } from "./houses";
import { findRooms, type Room } from "./rooms";

export type OpeningView = {
  readonly id: string;
  readonly kind: OpeningKind;
  readonly offset: number;
};

/** One wall as the scene should draw it, with its fittings in order along it. */
export type WallView = {
  readonly id: string;
  readonly path: Path;
  readonly openings: readonly OpeningView[];
  /** The house it's part of, which every wall joined to it shares and is painted by. */
  readonly house: string | null;
};

/** A round post at a joint, which closes the seam where walls meet at any angle. */
export type PostView = {
  readonly id: string;
  readonly at: Vec2;
  /** The house it's part of, as a wall's is. */
  readonly house: string | null;
};

/**
 * Everything the scene draws for walls drawn by hand. Rooms come largest
 * first, so a room drawn inside another is laid over it.
 */
export type PlanView = {
  readonly walls: readonly WallView[];
  readonly posts: readonly PostView[];
  readonly rooms: readonly Room[];
};

export const viewPlan = (plan: BuildPlan): PlanView => {
  const houses = housesIn(plan);

  return {
    walls: Object.values(plan.walls).map(({ id, path, from }) => ({
      id,
      path,
      openings: openingsOn(plan, id).map(({ id: opening, kind, offset }) => ({
        id: opening,
        kind,
        offset,
      })),
      house: houses.get(from) ?? null,
    })),
    posts: Object.values(plan.nodes).map(({ id, at }) => ({
      id,
      at,
      house: houses.get(id) ?? null,
    })),
    rooms: findRooms(plan).sort((a, b) => b.area - a.area),
  };
};
