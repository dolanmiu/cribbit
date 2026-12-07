import { type GridPoint, pointKey } from "../grid/gridPoint";
import type { OpeningKind } from "../openings/openingKind";
import { type BuildPlan, hasWall, openingAt } from "../plan/buildPlan";
import { type BuildAction, isActionAllowed } from "../plan/buildPlanReducer";
import { type SegmentKey, segmentKey, type WallSegment } from "../walls/wallSegment";

/** Standing walls are solid; the pending change is drawn as a tinted ghost. */
export type WallTone = "solid" | "add" | "remove" | "blocked";

/** One segment as the scene should draw it. */
export type WallView = {
  readonly key: SegmentKey;
  readonly segment: WallSegment;
  readonly opening: OpeningKind | null;
  readonly tone: WallTone;
};

/** A round post that fills the joint where walls meet at any angle. */
export type PostView = {
  readonly key: string;
  readonly point: GridPoint;
  readonly tone: WallTone;
};

/**
 * Derives every wall to draw from the plan and the pending action, so the preview
 * is never tracked separately from the change it previews.
 */
export function viewWalls(plan: BuildPlan, action: BuildAction | null): WallView[] {
  const standing = Object.entries(plan.walls).map(([key, segment]): WallView => ({
    key,
    segment,
    opening: openingAt(plan, key),
    tone: "solid",
  }));

  if (action === null) {
    return standing;
  }

  switch (action.type) {
    case "raiseWalls": {
      const tone = isActionAllowed(plan, action) ? "add" : "blocked";
      const added = action.segments
        .filter((segment) => !hasWall(plan, segmentKey(segment)))
        .map((segment): WallView => ({ key: segmentKey(segment), segment, opening: null, tone }));

      return [...standing, ...added];
    }
    case "removeWalls": {
      const removed = new Set(action.keys);

      return standing.map((view) => (removed.has(view.key) ? { ...view, tone: "remove" } : view));
    }
    case "fitOpening":
      // Once fitted, the same fitting under the pointer is simply built, not a preview.
      return standing.map((view) =>
        view.key === action.key && view.opening !== action.kind
          ? { ...view, opening: action.kind, tone: "add" }
          : view,
      );
    case "removeOpening":
      return standing.map((view) => (view.key === action.key ? { ...view, tone: "remove" } : view));
  }
}

/** A corner shared with a standing wall keeps a solid post, so ghosts never hide it. */
export function viewPosts(walls: readonly WallView[]): PostView[] {
  const posts = new Map<string, PostView>();

  for (const view of walls) {
    for (const point of [view.segment.from, view.segment.to]) {
      const key = pointKey(point);
      const existing = posts.get(key);

      if (existing === undefined || (existing.tone !== "solid" && view.tone === "solid")) {
        posts.set(key, { key, point, tone: view.tone });
      }
    }
  }

  return [...posts.values()];
}
