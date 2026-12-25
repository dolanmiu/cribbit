import { describe, expect, it } from "vitest";

import { sampleHire } from "../../crib/sampleHires.test-utils";
import { chartLayout } from "./chartLayout";

const offered = { hiredAnswer: null };
const refused = { hiredAnswer: { agrees: false, why: "I've enough on." } };

const spotsOf = (chart: ReturnType<typeof chartLayout>) =>
  Object.fromEntries(chart.critters.map(({ id, across, row }) => [id, { across, row }]));

describe("chartLayout", () => {
  it("stands a manager over the middle of its team, and leaves the rest out", () => {
    const chart = chartLayout(
      ["pip", "fern", "moss", "clover"],
      [sampleHire("pip", "fern"), sampleHire("pip", "moss")],
    );

    expect(spotsOf(chart)).toEqual({
      pip: { across: 1, row: 0 },
      fern: { across: 0.5, row: 1 },
      moss: { across: 1.5, row: 1 },
    });
    expect(chart).toMatchObject({ alone: ["clover"], across: 2, rows: 2 });
  });

  it("puts a critter under all of its managers, with the longer line going round whoever's between", () => {
    const chart = chartLayout(
      ["pip", "fern", "moss"],
      [sampleHire("pip", "fern"), sampleHire("fern", "moss"), sampleHire("pip", "moss")],
    );
    const spots = spotsOf(chart);
    const long = chart.lines.find(({ hire }) => hire.manager === "pip" && hire.hired === "moss");

    expect([spots.pip.row, spots.fern.row, spots.moss.row]).toEqual([0, 1, 2]);
    expect(long?.path).toHaveLength(3);
    // Half of Fern's card is half a critter wide, and the line keeps clear of it.
    expect(Math.abs((long?.path[1].across ?? 0) - spots.fern.across)).toBeGreaterThan(0.6);
  });

  it("orders each row so the lines don't cross when they needn't", () => {
    const chart = chartLayout(
      ["pip", "fern", "moss", "clover", "bramble", "hazel"],
      [
        sampleHire("pip", "hazel"),
        sampleHire("pip", "bramble"),
        sampleHire("fern", "moss"),
        sampleHire("fern", "clover"),
      ],
    );
    const { pip, fern, moss, clover, bramble, hazel } = spotsOf(chart);
    const [left, right] =
      pip.across < fern.across
        ? [
            [bramble, hazel],
            [moss, clover],
          ]
        : [
            [moss, clover],
            [bramble, hazel],
          ];

    expect(Math.max(...left.map(({ across }) => across))).toBeLessThan(
      Math.min(...right.map(({ across }) => across)),
    );
  });

  it("puts a critter with two managers between their teams", () => {
    const chart = chartLayout(
      ["bramble", "pip", "clover", "fern", "hazel", "moss", "wren"],
      [
        sampleHire("bramble", "pip"),
        sampleHire("bramble", "clover"),
        sampleHire("pip", "fern"),
        sampleHire("pip", "moss"),
        sampleHire("clover", "moss"),
        sampleHire("clover", "hazel"),
        sampleHire("moss", "wren"),
        sampleHire("bramble", "wren"),
      ],
    );
    const { pip, clover, fern, moss, hazel } = spotsOf(chart);
    const mirrored = pip.across < clover.across ? 1 : -1;

    expect((moss.across - fern.across) * mirrored).toBeGreaterThan(0);
    expect((hazel.across - moss.across) * mirrored).toBeGreaterThan(0);
  });

  it("never stands two critters on each other, however tangled the household", () => {
    const ids = Array.from({ length: 12 }, (_, index) => `critter-${index}`);
    const hires = ids.flatMap((manager, from) =>
      ids
        .filter((_, to) => to > from && (from * 7 + to * 3) % 4 === 0)
        .map((hired) => sampleHire(manager, hired)),
    );
    const { critters, across } = chartLayout(ids, hires);
    const gaps = critters.flatMap((one, index) =>
      critters
        .slice(index + 1)
        .filter(({ row }) => row === one.row)
        .map((other) => Math.abs(other.across - one.across)),
    );

    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(0.999);
    critters.forEach((spot) => {
      expect(spot.across).toBeGreaterThanOrEqual(0.499);
      expect(spot.across).toBeLessThanOrEqual(across - 0.499);
    });
  });

  it("draws offers but not refusals, nor an offer that would go round in a circle", () => {
    const offer = sampleHire("moss", "clover", offered);
    const chart = chartLayout(
      ["pip", "fern", "moss", "clover"],
      [
        sampleHire("pip", "fern"),
        sampleHire("fern", "pip", offered),
        offer,
        sampleHire("pip", "moss", refused),
      ],
    );

    expect(chart.lines.map(({ hire }) => `${hire.manager} ${hire.hired}`)).toEqual([
      "pip fern",
      "moss clover",
    ]);
    expect(chartLayout(["pip"], [sampleHire("pip", "gone")])).toEqual({
      critters: [],
      lines: [],
      alone: ["pip"],
      across: 0,
      rows: 0,
    });
  });
});
