import type { Path } from "../geometry/polyline";
import { distance } from "../geometry/vec2";
import { type BuildPlan, wallsAt } from "../plan/buildPlan";
import { type BuildAction, buildPlanReducer, isActionAllowed } from "../plan/buildPlanReducer";
import type { OpeningView, PlanView, Tone, WallView } from "./planViews";

const mapWalls = (view: PlanView, change: (wall: WallView) => WallView): PlanView => {
  return { ...view, walls: view.walls.map(change) };
};

/** Re-tones the listed fittings, leaving walls without any of them untouched. */
const toneOpenings = (wall: WallView, ids: ReadonlySet<string>, tone: Tone): WallView => {
  return wall.openings.some((opening) => ids.has(opening.id))
    ? {
        ...wall,
        openings: wall.openings.map((opening) =>
          ids.has(opening.id) ? { ...opening, tone } : opening,
        ),
      }
    : wall;
};

/**
 * New walls as ghosts, with ghost posts at their ends where no joint stands yet.
 * A fitting the new wall would cut through is shown about to go.
 */
const previewBuild = (plan: BuildPlan, view: PlanView, paths: readonly Path[]): PlanView => {
  const built = buildPlanReducer(plan, { type: "buildWalls", paths });
  const lost = new Set(
    Object.keys(plan.openings).filter((id) => !Object.hasOwn(built.openings, id)),
  );
  const drafts = paths.map((path, index): WallView => ({
    id: `draft ${index}`,
    path,
    tone: "add",
    openings: [],
    house: null,
  }));
  const ends = paths
    .flatMap((path) => [path[0], path[path.length - 1]])
    .filter((at, index, all) => all.findIndex((other) => distance(other, at) < 1e-6) === index)
    .filter((at) => !view.posts.some((post) => distance(post.at, at) < 1e-6))
    .map((at, index) => ({ id: `draft post ${index}`, at, tone: "add" as const, house: null }));

  return {
    ...view,
    walls: view.walls.map((wall) => toneOpenings(wall, lost, "remove")),
    drafts,
    posts: [...view.posts, ...ends],
  };
};

const previewRemoval = (
  plan: BuildPlan,
  view: PlanView,
  walls: ReadonlySet<string>,
  openings: ReadonlySet<string>,
): PlanView => {
  return {
    ...mapWalls(view, (wall) =>
      walls.has(wall.id) ? { ...wall, tone: "remove" } : toneOpenings(wall, openings, "remove"),
    ),
    posts: view.posts.map((post) =>
      wallsAt(plan, post.id).every((wall) => walls.has(wall.id))
        ? { ...post, tone: "remove" }
        : post,
    ),
  };
};

/**
 * Lays the pending change over the built plan, so the preview is never tracked
 * apart from the change it previews. Walls the change leaves alone keep their
 * view objects, so the scene does not redraw them.
 */
export const previewAction = (
  plan: BuildPlan,
  view: PlanView,
  action: BuildAction | null,
): PlanView => {
  if (action === null) {
    return view;
  }

  switch (action.type) {
    case "buildWalls":
      return previewBuild(plan, view, action.paths);
    case "fitOpening": {
      const fitted: OpeningView = {
        id: action.id,
        kind: action.kind,
        offset: action.offset,
        tone: isActionAllowed(plan, action) ? "add" : "blocked",
      };

      return mapWalls(view, (wall) =>
        wall.id === action.wall ? { ...wall, openings: [...wall.openings, fitted] } : wall,
      );
    }
    case "moveOpening":
      return mapWalls(view, (wall) =>
        wall.id === plan.openings[action.id].wall
          ? {
              ...wall,
              openings: wall.openings.map((opening) =>
                opening.id === action.id
                  ? { ...opening, offset: action.offset, tone: "add" }
                  : opening,
              ),
            }
          : wall,
      );
    case "remove":
      return previewRemoval(plan, view, new Set(action.walls), new Set(action.openings));
  }
};
