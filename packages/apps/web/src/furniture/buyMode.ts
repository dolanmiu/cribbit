import { hasFound, type Tallies, treasureProgress } from "@punktown/crib";
import {
  blockOf,
  type FurnitureSetting,
  householdScale,
  type PlacedFurniture,
  quarterTurn,
  storeyOf,
  type Vec2,
} from "@punktown/crib/ground";
import { costOf, type FurnitureKind, isTreasure } from "@punktown/models";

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
  /** Where the pointer is on the floor being furnished, snapped, or `null` while it's off the meadow. */
  readonly at: Vec2 | null;
  /** Which storey is being furnished, as far up as anything's built: see `floorOf`. */
  readonly storey: number;
};

export type BuyEvent =
  | { readonly type: "choose"; readonly kind: FurnitureKind }
  | { readonly type: "pickUp"; readonly piece: PlacedFurniture }
  | { readonly type: "point"; readonly at: Vec2 }
  | { readonly type: "goToFloor"; readonly storey: number }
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

export const idleBuy: BuyState = { held: null, at: null, storey: 0 };

/** The highest storey there is to furnish: the top of the tallest house. */
export const topFloorOf = ({ home }: Pick<BuyWorld, "home">): number => {
  return Math.max(0, ...Object.keys(home.town.blocks).map((id) => blockOf(id).storey));
};

/** The storey being furnished, which is no higher than anything still stands. */
export const floorOf = ({ storey }: BuyState, world: Pick<BuyWorld, "home">): number => {
  return Math.min(storey, topFloorOf(world));
};

/**
 * How finely pieces line up: on a grid a quarter of a unit across as they're
 * modelled, so counters stand flush in a row and the rest sit square.
 */
const snapStep = 0.25 * householdScale;

/** The nearest place on the grid, to two decimal places, so where a piece is stored is a tidy number. */
const snapped = ({ x, z }: Vec2): Vec2 => {
  const onGrid = (at: number) => Number((Math.round(at / snapStep) * snapStep).toFixed(2));

  return { x: onGrid(x), z: onGrid(z) };
};

/** The piece in hand where the pointer is, or `null` with nothing in hand or nowhere to put it. */
export const ghostOf = (state: BuyState, world: BuyWorld): BuyGhost | null => {
  const { held, at } = state;

  if (held === null || at === null) {
    return null;
  }

  const { id, kind, rotation } = held;
  const storey = floorOf(state, world);
  const spot = { id, kind, at, rotation, storey };
  // No spot makes a piece cheaper or finds a treasure, so those say more than where it would go.
  const misfit =
    treasureHitch(held, world) ??
    (shortBy(held, world.acorns) > 0 ? "short of acorns" : misfitOf(spot, world));

  return { kind, at, rotation, storey, misfit };
};

/** Putting the piece in hand down where the ghost stands, if it fits there. */
const dropped = (state: BuyState, world: BuyWorld): BuyCommit | null => {
  const ghost = ghostOf(state, world);

  if (state.held === null || ghost === null || ghost.misfit !== null) {
    return null;
  }

  const { kind, at, rotation, storey } = ghost;

  return state.held.id === null
    ? { type: "place", piece: { kind, at, rotation, storey } }
    : { type: "move", id: state.held.id, setting: { at, rotation, storey } };
};

/**
 * One step of Buy mode: the state after `event`, and anything it writes to
 * the crib. Choosing something to buy or picking up a piece puts it in hand; it
 * follows the pointer, turns a quarter at a time, and goes down with a click
 * wherever it fits and the crib can pay for it. It goes on whichever floor is
 * being furnished, which is the one a piece was on once it's picked up. Putting
 * it away takes a placed piece out of the crib, or puts a new one back on the
 * shelf.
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

      return {
        state: { held: { kind, rotation, id }, at, storey: storeyOf(event.piece) },
        commit: null,
      };
    }
    case "point":
      return { state: { ...state, at: snapped(event.at) }, commit: null };
    case "goToFloor":
      return {
        // Nowhere on it till the pointer moves, or the piece would show where it isn't pointed at.
        state: {
          ...state,
          at: null,
          storey: Math.min(Math.max(0, event.storey), topFloorOf(world)),
        },
        commit: null,
      };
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

/** What each reason a piece won't fit says to the player. */
const misfitNotes: Readonly<Record<Misfit, string>> = {
  "off the land": "It needs land under it. Raise some in Build",
  "off the floor": "There's no floor there to stand it on",
  "no way up": "Nobody could get up to it: there's no room for stairs",
  "across a wall": "It won't fit across a wall",
  "on the stairs": "It would block the stairs",
  "on another piece": "Something's already there",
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
    return misfitNotes[ghost.misfit];
  }

  return state.held.id === null
    ? "Click to put it down · R to turn"
    : "Click to put it down · R to turn · Delete to put it away";
};
