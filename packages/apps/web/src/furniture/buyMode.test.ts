import { describe, expect, it } from "vitest";

import { startingTallies } from "@cribbit/crib";
import { groundSize, type PlacedFurniture, quarterTurn } from "@cribbit/crib/ground";
import { island, nearPlots, townWith } from "@cribbit/crib/testing/sampleTown";

import { p } from "../building/planFixtures.test-utils";
import {
  type BuyEvent,
  buyNote,
  type BuyState,
  buyStep,
  type BuyWorld,
  ghostOf,
  idleBuy,
} from "./buyMode";

const armchair: PlacedFurniture = { id: "f1", kind: "armchair", at: p(1, 5), rotation: 0 };
const world: BuyWorld = {
  home: island,
  furniture: [armchair],
  acorns: 120,
  tallies: startingTallies,
};

/** Runs `events` from Buy mode with nothing in hand, keeping every write they make. */
const run = (...events: BuyEvent[]) => runIn(world, ...events);

/** Runs `events` in `within`, from Buy mode with nothing in hand. */
const runIn = (within: BuyWorld, ...events: BuyEvent[]) => {
  return events.reduce<{ state: BuyState; commits: unknown[] }>(
    ({ state, commits }, event) => {
      const step = buyStep(state, event, within);

      return {
        state: step.state,
        commits: step.commit === null ? commits : [...commits, step.commit],
      };
    },
    { state: idleBuy, commits: [] },
  );
};

describe("buyStep", () => {
  it("won't put a piece in the sea, and says what it needs", () => {
    const small: BuyWorld = {
      ...world,
      home: { ...island, town: townWith({}, [], nearPlots.slice(0, 30)) },
    };
    const atSea = runIn(
      small,
      { type: "choose", kind: "rug" },
      { type: "point", at: p(11, -7) },
      { type: "drop" },
    );

    expect(atSea.commits).toEqual([]);
    expect(buyNote(atSea.state, small)).toBe("It needs land under it. Raise some in Build");
  });

  it("puts a treasure down free once the crib has found it, and only one of each", () => {
    const putOut = (within: BuyWorld) =>
      runIn(
        within,
        { type: "choose", kind: "garden-gnome" },
        { type: "point", at: p(-1.2, 6.9) },
        { type: "drop" },
      );
    const someFound: BuyWorld = {
      ...world,
      acorns: 0,
      tallies: { ...startingTallies, done: 7, stored: true },
    };
    const hidden = putOut(someFound);

    expect(hidden.commits).toEqual([]);
    expect(ghostOf(hidden.state, someFound)?.misfit).toBe("not found yet");
    expect(buyNote(hidden.state, someFound)).toBe("It turns up with 10 tasks done: 3 to go");

    const found: BuyWorld = { ...someFound, tallies: { ...someFound.tallies, done: 10 } };

    expect(putOut(found).commits).toEqual([
      { type: "place", piece: { kind: "garden-gnome", at: p(-1.2, 6.9), rotation: 0 } },
    ]);

    const gnome: PlacedFurniture = {
      id: "garden-gnome",
      kind: "garden-gnome",
      at: p(2, 2),
      rotation: 0,
    };
    const alreadyOut: BuyWorld = { ...found, furniture: [armchair, gnome] };
    const again = putOut(alreadyOut);

    expect(again.commits).toEqual([]);
    expect(buyNote(again.state, alreadyOut)).toBe(
      "It's already out: click it in the meadow to move it",
    );
  });

  it("won't put a new piece down the crib can't pay for, but moves one it already has", () => {
    const poor: BuyWorld = { ...world, acorns: 25 };
    const bought = runIn(
      poor,
      { type: "choose", kind: "bed" },
      { type: "point", at: p(-1.2, 6.9) },
      { type: "drop" },
    );

    expect(bought.commits).toEqual([]);
    expect(ghostOf(bought.state, poor)?.misfit).toBe("short of acorns");
    expect(buyNote(bought.state, poor)).toBe("It needs 15 more acorns");
    expect(buyNote(bought.state, { ...poor, acorns: 39 })).toBe("It needs 1 more acorn");

    const moved = runIn(
      { ...poor, acorns: 0 },
      { type: "pickUp", piece: armchair },
      { type: "point", at: p(-1.2, 6.9) },
      { type: "drop" },
    );

    expect(moved.commits).toEqual([
      { type: "move", id: "f1", setting: { at: p(-1.2, 6.9), rotation: 0 } },
    ]);
  });

  it("puts a new piece down where it's pointed, on a grid pieces line up by", () => {
    const { state, commits } = run(
      { type: "choose", kind: "bed" },
      { type: "point", at: p(-1.16, 6.92) },
      { type: "drop" },
    );

    expect(commits).toEqual([
      { type: "place", piece: { kind: "bed", at: p(-1.2, 6.9), rotation: 0 } },
    ]);
    expect(state.held).toBeNull();
  });

  it("lets counters stand flush in a row, and never one in another", () => {
    const counter: PlacedFurniture = {
      id: "f2",
      kind: "kitchen-counter",
      at: p(-3, 6),
      rotation: 0,
    };
    const { width } = groundSize("kitchen-counter", 0);
    const beside = (gap: number) =>
      runIn(
        { ...world, acorns: 500, furniture: [counter] },
        { type: "choose", kind: "kitchen-counter" },
        { type: "point", at: p(-3 + width + gap, 6) },
        { type: "drop" },
      ).commits;

    expect(beside(0.02)).toEqual([
      { type: "place", piece: { kind: "kitchen-counter", at: p(-3 + width, 6), rotation: 0 } },
    ]);
    expect(beside(-0.1)).toEqual([]);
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
      { type: "point", at: p(-2.1, 3) },
      { type: "drop" },
    );

    expect(commits).toEqual([
      { type: "move", id: "f1", setting: { at: p(-2.1, 3), rotation: quarterTurn } },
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
