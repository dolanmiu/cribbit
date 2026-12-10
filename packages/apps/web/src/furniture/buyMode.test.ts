import { describe, expect, it } from "vitest";

import { meadowLot } from "../building/lot/lot";
import { emptyPlan } from "../building/plan/buildPlan";
import { p } from "../building/planFixtures.test-utils";
import { type BuyEvent, buyNote, type BuyState, buyStep, ghostOf, idleBuy } from "./buyMode";
import { type PlacedFurniture, quarterTurn } from "./footprint";
import type { FurnitureWorld } from "./furnitureFit";

const armchair: PlacedFurniture = { id: "f1", kind: "armchair", at: p(1, 5), rotation: 0 };
const world: FurnitureWorld = { lot: meadowLot, plan: emptyPlan, furniture: [armchair] };

/** Runs `events` from Buy mode with nothing in hand, keeping every write they make. */
const run = (...events: BuyEvent[]) => {
  return events.reduce<{ state: BuyState; commits: unknown[] }>(
    ({ state, commits }, event) => {
      const step = buyStep(state, event, world);

      return {
        state: step.state,
        commits: step.commit === null ? commits : [...commits, step.commit],
      };
    },
    { state: idleBuy, commits: [] },
  );
};

describe("buyStep", () => {
  it("puts a new piece down where it's pointed, on the quarter-unit grid", () => {
    const { state, commits } = run(
      { type: "choose", kind: "bed" },
      { type: "point", at: p(-1.13, 6.9) },
      { type: "drop" },
    );

    expect(commits).toEqual([
      { type: "place", piece: { kind: "bed", at: p(-1.25, 7), rotation: 0 } },
    ]);
    expect(state.held).toBeNull();
  });

  it("turns the piece in hand a quarter at a time, all the way round", () => {
    const turned = run({ type: "choose", kind: "rug" }, { type: "turn" }, { type: "turn" });

    expect(turned.state.held?.rotation).toBeCloseTo(2 * quarterTurn);
    expect(
      run(
        { type: "choose", kind: "rug" },
        ...Array.from({ length: 4 }, () => ({ type: "turn" }) as const),
      ).state.held?.rotation,
    ).toBeCloseTo(0);
  });

  it("keeps the piece in hand when it doesn't fit, and says why", () => {
    const { state, commits } = run(
      { type: "choose", kind: "bed" },
      { type: "point", at: p(1, 5) },
      { type: "drop" },
    );

    expect(commits).toEqual([]);
    expect(state.held?.kind).toBe("bed");
    expect(ghostOf(state, world)?.misfit).toBe("on another piece");
    expect(buyNote(state, world)).toBe("Something's already there");
  });

  it("picks a placed piece up to move and turn it, writing only where it ends up", () => {
    const { state, commits } = run(
      { type: "pickUp", piece: armchair },
      { type: "turn" },
      { type: "point", at: p(-2, 3) },
      { type: "drop" },
    );

    expect(commits).toEqual([
      { type: "move", id: "f1", setting: { at: p(-2, 3), rotation: quarterTurn } },
    ]);
    expect(state.held).toBeNull();
  });

  it("puts a placed piece away for good, but a new one only back on the shelf", () => {
    expect(run({ type: "pickUp", piece: armchair }, { type: "putAway" }).commits).toEqual([
      { type: "remove", id: "f1" },
    ]);
    expect(run({ type: "choose", kind: "bed" }, { type: "putAway" }).commits).toEqual([]);
  });

  it("drops nothing while the pointer is off the meadow, and nothing at all when cancelled", () => {
    expect(
      run(
        { type: "choose", kind: "bed" },
        { type: "point", at: p(0, 3) },
        { type: "leave" },
        { type: "drop" },
      ).commits,
    ).toEqual([]);
    expect(run({ type: "pickUp", piece: armchair }, { type: "cancel" })).toEqual({
      state: { held: null, at: armchair.at },
      commits: [],
    });
  });

  it("tells the player what to do next", () => {
    expect(buyNote(idleBuy, world)).toBe("Pick something to buy, or click a piece to move it");
    expect(buyNote(run({ type: "pickUp", piece: armchair }).state, world)).toBe(
      "Click to put it down · R to turn · Delete to put it away",
    );
  });
});
