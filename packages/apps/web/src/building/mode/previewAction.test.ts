import { describe, expect, it } from "vitest";

import { built, fitted, p, square, wallBetween } from "../planFixtures.test-utils";
import { viewPlan } from "./planViews";
import { previewAction } from "./previewAction";

const plain = built([p(1, 2), p(5, 2)], [p(5, 2), p(5, 5)]);
const south = wallBetween(plain, p(1, 2), p(5, 2));
const east = wallBetween(plain, p(5, 2), p(5, 5));
const plan = fitted(fitted(plain, south, "door", 1), south, "window", 3);
const view = viewPlan(plan);

describe("previewAction", () => {
  it("shows the plan as built when nothing is pending", () => {
    expect(previewAction(plan, view, null)).toBe(view);
    expect(view.walls.map((wall) => wall.tone)).toEqual(["solid", "solid"]);
    expect(view.posts).toHaveLength(3);
  });

  it("lists rooms largest first, so a room inside another is laid over it", () => {
    const rooms = viewPlan(built(square(0, 0, 1), square(3, 0, 2))).rooms;

    expect(rooms.map((room) => room.area)).toEqual([4, 1]);
  });

  it("ghosts new walls, with posts only where no joint stands yet", () => {
    const preview = previewAction(plan, view, {
      type: "buildWalls",
      paths: [
        [p(5, 5), p(1, 5)],
        [p(1, 5), p(1, 4)],
      ],
    });

    expect(preview.drafts.map((draft) => [draft.id, draft.tone])).toEqual([
      ["draft 0", "add"],
      ["draft 1", "add"],
    ]);
    expect(preview.posts.slice(3).map((post) => post.at)).toEqual([p(1, 5), p(1, 4)]);
    expect(preview.walls).toEqual(view.walls);
  });

  it("warns of a fitting a new wall would cut through", () => {
    const preview = previewAction(plan, view, { type: "buildWalls", paths: [[p(2, 1), p(2, 3)]] });
    const cut = preview.walls.find((wall) => wall.id === south);

    expect(cut?.openings.map((opening) => opening.tone)).toEqual(["remove", "solid"]);
    expect(preview.walls.find((wall) => wall.id === east)).toBe(view.walls[1]);
  });

  it("ghosts a fitting where it would go, or as blocked where there is no room", () => {
    const fits = previewAction(plan, view, {
      type: "fitOpening",
      id: "o9",
      wall: south,
      kind: "window",
      offset: 2,
    });
    const blocked = previewAction(plan, view, {
      type: "fitOpening",
      id: "o9",
      wall: south,
      kind: "window",
      offset: 1.2,
    });

    expect(fits.walls[0].openings.map((opening) => opening.tone)).toEqual([
      "solid",
      "solid",
      "add",
    ]);
    expect(blocked.walls[0].openings.map((opening) => opening.tone)).toEqual([
      "solid",
      "solid",
      "blocked",
    ]);
    expect(fits.walls[1]).toBe(view.walls[1]);
  });

  it("ghosts a fitting being slid at its new place", () => {
    const preview = previewAction(plan, view, { type: "moveOpening", id: "o6", offset: 2 });

    expect(preview.walls[0].openings).toEqual([
      { id: "o6", kind: "door", offset: 2, tone: "add" },
      { id: "o7", kind: "window", offset: 3, tone: "solid" },
    ]);
    expect(preview.walls[1]).toBe(view.walls[1]);
  });

  it("marks what a removal takes, and the posts left with nothing", () => {
    const walls = previewAction(plan, view, { type: "remove", walls: [east], openings: [] });
    const door = previewAction(plan, view, { type: "remove", walls: [], openings: ["o6"] });

    expect(walls.walls.map((wall) => wall.tone)).toEqual(["solid", "remove"]);
    expect(walls.posts.map((post) => post.tone)).toEqual(["solid", "solid", "remove"]);
    expect(door.walls[0].openings.map((opening) => opening.tone)).toEqual(["remove", "solid"]);
    expect(door.walls[1]).toBe(view.walls[1]);
  });
});
