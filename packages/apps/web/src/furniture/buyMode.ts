import { hasFound, type Tallies, treasureProgress } from "@cribbit/crib";
import { costOf, type FurnitureKind, isTreasure } from "@cribbit/models";

import type { Vec2 } from "../building/geometry/vec2";
import { fixtureUnder } from "../building/lot/fixtures";
import { footprintOf, type FurnitureSetting, type PlacedFurniture, quarterTurn } from "./footprint";
import { type FurnitureWorld, type Misfit, misfitOf } from "./furnitureFit";
import { milestoneOf } from "./treasureWords";

/** A piece in hand: one being bought, or one picked up to move. */
export type HeldPiece = {
  readonly kind: FurnitureKind;
  readonly rotation: number;
  /** The piece being moved, or `null` for a new one being bought. */
  readonly id: string | null;
};

export type BuyState = {
  readonly held: HeldPiece | null;
  /** Where the pointer is on the ground, snapped, or `null` while it's off the meadow. */
  readonly at: Vec2 | null;
};

export type BuyEvent =
  | { readonly type: "choose"; readonly kind: FurnitureKind }
  | { readonly type: "pickUp"; readonly piece: PlacedFurniture }
  | { readonly type: "point"; readonly at: Vec2 }
  | { readonly type: "leave" }
  | { readonly type: "turn" }
  | { readonly type: "drop" }
  | { readonly type: "putAway" }
  | { readonly type: "cancel" };

/** What a step of Buy mode writes to the crib. */
export type BuyCommit =
  | { readonly type: "place"; readonly piece: Omit<PlacedFurniture, "id"> }
  | { readonly type: "move"; readonly id: string; readonly setting: FurnitureSetting }
  | { readonly type: "remove"; readonly id: string };

/** The piece in hand, drawn where it would go, and why it can't if it can't. */
export type BuyGhost = Omit<PlacedFurniture, "id"> & { readonly misfit: Hitch | null };

/**
 * What Buy mode works in: the ground a piece has to fit, the acorns a new one
 * is paid from, and the tallies that say which treasures the crib has found.
 */
export type BuyWorld = FurnitureWorld & {
  readonly acorns: number;
  readonly tallies: Tallies;
};

/**
 * Why the piece in hand can't go down: it won't fit there, the crib can't pay
 * for it, or it's a treasure the crib hasn't found yet or already has out.
 */
export type Hitch = Misfit | "short of acorns" | "not found yet" | "already out";

/**
 * How many more acorns a new piece costs than the crib holds, or 0 when it
 * can pay. A piece being moved is already paid for, and a treasure is free.
 */
export const shortBy = (held: HeldPiece, acorns: number): number => {
  return held.id === null ? Math.max(0, costOf(held.kind) - acorns) : 0;
};

/**
 * Why a new treasure can't come off its shelf: the crib hasn't found it yet,
 * or it's already out, since there's one of each. `null` for anything else.
 */
const treasureHitch = (held: HeldPiece, world: BuyWorld): Hitch | null => {
  if (held.id !== null || !isTreasure(held.kind)) {
    return null;
  }

  if (!hasFound(world.tallies, held.kind)) {
    return "not found yet";
  }

  return world.furniture.some(({ kind }) => kind === held.kind) ? "already out" : null;
};

export const idleBuy: BuyState = { held: null, at: null };

/** How finely pieces line up: on a quarter-unit grid, so rows of them sit square. */
const snapStep = 0.25;

const snapped = ({ x, z }: Vec2): Vec2 => {
  return { x: Math.round(x / snapStep) * snapStep, z: Math.round(z / snapStep) * snapStep };
};

/** The piece in hand where the pointer is, or `null` with nothing in hand or nowhere to put it. */
export const ghostOf = ({ held, at }: BuyState, world: BuyWorld): BuyGhost | null => {
  if (held === null || at === null) {
    return null;
  }

  const spot = { id: held.id, kind: held.kind, at, rotation: held.rotation };
  // No spot makes a piece cheaper or finds a treasure, so those say more than where it would go.
  const misfit =
    treasureHitch(held, world) ??
    (shortBy(held, world.acorns) > 0 ? "short of acorns" : misfitOf(spot, world));

  return { kind: held.kind, at, rotation: held.rotation, misfit };
};

/** Putting the piece in hand down where the ghost stands, if it fits there. */
const dropped = (state: BuyState, world: BuyWorld): BuyCommit | null => {
  const ghost = ghostOf(state, world);

  if (state.held === null || ghost === null || ghost.misfit !== null) {
    return null;
  }

  const { kind, at, rotation } = ghost;

  return state.held.id === null
    ? { type: "place", piece: { kind, at, rotation } }
    : { type: "move", id: state.held.id, setting: { at, rotation } };
};

/**
 * One step of Buy mode: the state after `event`, and anything it writes to
 * the crib. Choosing something to buy or picking up a piece puts it in hand; it
 * follows the pointer, turns a quarter at a time, and goes down with a click
 * wherever it fits and the crib can pay for it. Putting it away takes a placed
 * piece out of the crib, or puts a new one back on the shelf.
 */
export const buyStep = (
  state: BuyState,
  event: BuyEvent,
  world: BuyWorld,
): { readonly state: BuyState; readonly commit: BuyCommit | null } => {
  const { held } = state;

  switch (event.type) {
    case "choose":
      return {
        state: { ...state, held: { kind: event.kind, rotation: 0, id: null } },
        commit: null,
      };
    case "pickUp": {
      const { id, kind, rotation, at } = event.piece;

      return { state: { held: { kind, rotation, id }, at }, commit: null };
    }
    case "point":
      return { state: { ...state, at: snapped(event.at) }, commit: null };
    case "leave":
      return { state: { ...state, at: null }, commit: null };
    case "turn":
      return {
        state:
          held === null
            ? state
            : {
                ...state,
                held: { ...held, rotation: (held.rotation + quarterTurn) % (2 * Math.PI) },
              },
        commit: null,
      };
    case "drop": {
      const commit = dropped(state, world);

      return { state: commit === null ? state : { ...state, held: null }, commit };
    }
    case "putAway":
      return {
        state: { ...state, held: null },
        commit: held?.id == null ? null : { type: "remove", id: held.id },
      };
    case "cancel":
      return { state: { ...state, held: null }, commit: null };
  }
};

/** What each reason a piece won't fit says to the player, given where it would go. */
const misfitNotes: Readonly<Record<Misfit, (ghost: BuyGhost, world: BuyWorld) => string>> = {
  "off the lot": () => "It has to go on the lot",
  "on a fixture": (ghost, world) => {
    const name = fixtureUnder(footprintOf(ghost), world.lot.fixtures)?.name ?? "something";

    return `${name[0].toUpperCase()}${name.slice(1)} is in the way`;
  },
  "across a wall": () => "It won't fit across a wall",
  "on another piece": () => "Something's already there",
};

/** Whether a hitch is about where the piece would go, rather than whether it can be had. */
const isMisfit = (hitch: Hitch): hitch is Misfit => hitch in misfitNotes;

/** The tray's line for Buy mode: what to do next, or why the piece in hand won't go there. */
export const buyNote = (state: BuyState, world: BuyWorld): string => {
  const ghost = ghostOf(state, world);

  if (state.held === null) {
    return "Pick something to buy, or click a piece to move it";
  }

  const { kind } = state.held;
  const hitch = treasureHitch(state.held, world);

  if (hitch === "not found yet" && isTreasure(kind)) {
    const { counted, reach } = treasureProgress(world.tallies, kind);

    return `It turns up with ${milestoneOf(kind)}: ${reach - counted} to go`;
  }

  if (hitch === "already out") {
    return "It's already out: click it in the meadow to move it";
  }

  const short = shortBy(state.held, world.acorns);

  if (short > 0) {
    return `It needs ${short} more ${short === 1 ? "acorn" : "acorns"}`;
  }

  if (ghost?.misfit != null && isMisfit(ghost.misfit)) {
    return misfitNotes[ghost.misfit](ghost, world);
  }

  return state.held.id === null
    ? "Click to put it down · R to turn"
    : "Click to put it down · R to turn · Delete to put it away";
};
