import { describe, expect, it } from "vitest";

import { emptyPlan } from "../plan/buildPlan";
import { buildPlanReducer } from "../plan/buildPlanReducer";
import { runSegments } from "../walls/wallRun";
import { createSegment } from "../walls/wallSegment";
import { viewPosts, viewWalls } from "./wallViews";

const run = runSegments({ x: 0, z: 0 }, { x: 2, z: 0 });
const plan = buildPlanReducer(
  buildPlanReducer(emptyPlan, {
    type: "raiseWalls",
    segments: [...run, createSegment({ x: 0, z: 0 }, { x: 1, z: 1 })],
  }),
  { type: "fitOpening", key: "1,0:2,0", kind: "window" },
);

function tones(views: ReturnType<typeof viewWalls>) {
  return Object.fromEntries(views.map((view) => [view.key, `${view.tone} ${view.opening ?? "-"}`]));
}

describe("viewWalls", () => {
  it("draws every standing wall solid when nothing is pending", () => {
    expect(tones(viewWalls(plan, null))).toEqual({
      "0,0:1,0": "solid -",
      "1,0:2,0": "solid window",
      "0,0:1,1": "solid -",
    });
  });

  it("adds ghosts for new walls only, tinted by whether they can stand", () => {
    const extend = runSegments({ x: 1, z: 0 }, { x: 3, z: 0 });
    const crossing = [createSegment({ x: 1, z: 0 }, { x: 0, z: 1 })];

    expect(tones(viewWalls(plan, { type: "raiseWalls", segments: extend }))).toMatchObject({
      "1,0:2,0": "solid window",
      "2,0:3,0": "add -",
    });
    expect(tones(viewWalls(plan, { type: "raiseWalls", segments: crossing }))["0,1:1,0"]).toBe(
      "blocked -",
    );
  });

  it("marks walls and fittings about to come out, and previews a fitting in place", () => {
    expect(tones(viewWalls(plan, { type: "removeWalls", keys: ["0,0:1,0"] }))).toMatchObject({
      "0,0:1,0": "remove -",
      "1,0:2,0": "solid window",
    });
    expect(tones(viewWalls(plan, { type: "removeOpening", key: "1,0:2,0" }))).toMatchObject({
      "0,0:1,0": "solid -",
      "1,0:2,0": "remove window",
    });
    expect(
      tones(viewWalls(plan, { type: "fitOpening", key: "0,0:1,0", kind: "door" })),
    ).toMatchObject({ "0,0:1,0": "add door", "1,0:2,0": "solid window" });
    expect(
      tones(viewWalls(plan, { type: "fitOpening", key: "1,0:2,0", kind: "window" }))["1,0:2,0"],
    ).toBe("solid window");
  });
});

describe("viewPosts", () => {
  it("puts one post on each corner, solid wherever a standing wall meets it", () => {
    const views = viewWalls(plan, {
      type: "raiseWalls",
      segments: runSegments({ x: 2, z: 0 }, { x: 2, z: 2 }),
    });
    const posts = Object.fromEntries(viewPosts(views).map((post) => [post.key, post.tone]));

    expect(posts).toEqual({
      "0,0": "solid",
      "1,0": "solid",
      "2,0": "solid",
      "1,1": "solid",
      "2,1": "add",
      "2,2": "add",
    });
  });
});
