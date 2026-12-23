import { describe, expect, it } from "vitest";

import type { Vec2 } from "../geometry/vec2";
import { fitted, p, sides, walled } from "../ground.test-utils";
import type { Area } from "../lot/lot";
import type { OpeningKind } from "../openings/openingKind";
import type { BuildPlan } from "../plan/buildPlan";
import { navBlockers } from "./navBlockers";
import { containsCell, type NavCell, navCellAt, navCellCentre, navCellKey } from "./navGrid";
import { getNavNeighbours, isStepBlocked } from "./navNeighbours";

const lot: Area = { minX: 0, minZ: 0, maxX: 6, maxZ: 6 };
const room = walled(...sides(1, 1, 3));
/** The first of the room's sides, from (1, 1) to (4, 1). */
const southWall = "w0";

/** Breadth-first search, the simplest path-finder, to check what can reach what. */
const canReach = (plan: BuildPlan, from: Vec2, to: Vec2): boolean => {
  const blockers = navBlockers(plan);
  const goal = navCellKey(navCellAt(lot, to));
  const seen = new Set([navCellKey(navCellAt(lot, from))]);
  const queue: NavCell[] = [navCellAt(lot, from)];

  for (let cell = queue.shift(); cell !== undefined; cell = queue.shift()) {
    for (const next of getNavNeighbours(blockers, lot, cell)) {
      if (!seen.has(navCellKey(next))) {
        seen.add(navCellKey(next));
        queue.push(next);
      }
    }
  }

  return seen.has(goal);
};

const inside = p(2.5, 2.5);
const outside = p(5.5, 5.5);

const withFitting = (kind: OpeningKind): BuildPlan => {
  return fitted(room, southWall, kind, 1.5);
};

describe("navigation", () => {
  it("walks freely across an empty lot, diagonals included", () => {
    expect(getNavNeighbours([], lot, { col: 5, row: 5 })).toHaveLength(8);
    expect(getNavNeighbours([], lot, { col: 0, row: 0 })).toHaveLength(3);
    expect(canReach(walled(), inside, outside)).toBe(true);
  });

  it("seals a room whose walls close", () => {
    expect(canReach(room, inside, outside)).toBe(false);
  });

  it("lets people through a door but not a window", () => {
    expect(canReach(withFitting("window"), inside, outside)).toBe(false);
    expect(canReach(withFitting("door"), inside, outside)).toBe(true);
  });

  it("seals round rooms too", () => {
    const tower = Array.from({ length: 33 }, (_, step) => {
      const angle = (step / 32) * Math.PI * 2;

      return p(3 + Math.cos(angle) * 1.5, 3 + Math.sin(angle) * 1.5);
    });

    expect(canReach(walled(tower), p(3, 3), outside)).toBe(false);
  });

  it("blocks a step that would pass through a wall", () => {
    const blockers = navBlockers(room);

    expect(isStepBlocked(blockers, p(2, 0.5), p(2, 1.5))).toBe(true);
    expect(isStepBlocked(blockers, p(2, 1.5), p(2, 2.5))).toBe(false);
  });

  it("names cells by where they sit on the lot", () => {
    expect(navCellAt(lot, p(0.3, 0.6))).toEqual({ col: 1, row: 2 });
    expect(navCellCentre(lot, { col: 1, row: 2 })).toEqual(p(0.375, 0.625));
    expect(containsCell(lot, { col: 23, row: 23 })).toBe(true);
    expect(containsCell(lot, { col: 24, row: 0 })).toBe(false);
    expect(containsCell(lot, { col: 0, row: -1 })).toBe(false);
  });
});
