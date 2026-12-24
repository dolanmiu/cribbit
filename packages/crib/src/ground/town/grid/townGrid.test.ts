import { describe, expect, it } from "vitest";

import { distance } from "../../geometry/vec2";
import { openingRoom } from "../../openings/openingFit";
import { openingSpecs } from "../../openings/openingKind";
import { meadowGrid } from "./meadowGrid";
import { outOf, plotAt, sideEnds, sides } from "./townGrid";

const { plots, points } = meadowGrid;

describe("meadowGrid", () => {
  it("never moves, since every crib's houses are stored by its plots", () => {
    const places = plots.map(({ middle }) => `${middle.x.toFixed(4)},${middle.z.toFixed(4)}`);

    expect(plots).toHaveLength(283);
    expect(places.slice(0, 3)).toMatchInlineSnapshot(`
      [
        "-6.1937,6.3078",
        "-5.7512,5.0355",
        "-4.4658,5.2225",
      ]
    `);
    expect(places.slice(-3)).toMatchInlineSnapshot(`
      [
        "10.6945,8.3363",
        "11.1567,9.3843",
        "10.1178,9.3812",
      ]
    `);
  });

  it("covers the whole meadow, with no gap and no overlap", () => {
    const covered = plots.reduce((sum, { corners }) => {
      const outline = corners.map((corner) => points[corner]);

      return (
        sum +
        outline.reduce((area, { x, z }, index) => {
          const next = outline[(index + 1) % 4];

          return area + (x * next.z - next.x * z) / 2;
        }, 0)
      );
    }, 0);

    expect(covered).toBeCloseTo(28 * 20, 6);
  });

  it("leaves room for a door on every side of every plot", () => {
    const shortest = Math.min(
      ...plots.flatMap(({ id }) =>
        sides.map((side) => distance(...sideEnds(meadowGrid, id, side))),
      ),
    );

    expect(shortest).toBeGreaterThan(openingSpecs.door.width + 2 * openingRoom.endGap);
  });

  it("wanders, with plots meeting in threes and fives as well as fours", () => {
    const meeting = points.map(
      (_, point) => plots.filter(({ corners }) => corners.includes(point)).length,
    );

    expect(new Set(meeting)).toEqual(
      new Set([1, 2, 3, 4, 5, 6].filter((n) => meeting.includes(n))),
    );
    expect(meeting.filter((count) => count === 3).length).toBeGreaterThan(5);
    expect(meeting.filter((count) => count >= 5).length).toBeGreaterThan(5);
  });

  it("knows who's next door, whichever side they're asked from", () => {
    for (const { id, beside } of plots) {
      for (const next of beside) {
        expect(next === null || plots[next].beside.includes(id)).toBe(true);
      }
    }
  });
});

describe("plotAt", () => {
  it("finds the plot a place is on, and none off the meadow", () => {
    expect(plotAt(meadowGrid, plots[40].middle)?.id).toBe(40);
    expect(plotAt(meadowGrid, { x: 40, z: 0 })).toBeNull();
  });
});

describe("outOf", () => {
  it("points away from the plot's middle", () => {
    for (const side of sides) {
      const [from] = sideEnds(meadowGrid, 40, side);
      const out = outOf(meadowGrid, 40, side);
      const { middle } = plots[40];

      expect((from.x - middle.x) * out.x + (from.z - middle.z) * out.z).toBeGreaterThan(0);
    }
  });
});
