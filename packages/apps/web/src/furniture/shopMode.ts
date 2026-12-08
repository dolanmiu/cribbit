import type { FurnitureKind } from "@cribbit/models";

import type { Vec2 } from "../building/geometry/vec2";
import { type FurnitureSetting, type PlacedFurniture, quarterTurn } from "./footprint";
import { type FurnitureWorld, type Misfit, misfitOf } from "./furnitureFit";

/** A piece in hand: one from the shop, or one picked up to move. */
export type HeldPiece = {
  readonly kind: FurnitureKind;
  readonly rotation: number;
  /** The piece being moved, or `null` for a new one from the shop. */
  readonly id: string | null;
};

export type ShopState = {
  readonly held: HeldPiece | null;
  /** Where the pointer is on the ground, snapped, or `null` while it's off the meadow. */
  readonly at: Vec2 | null;
};

export type ShopEvent =
  | { readonly type: "choose"; readonly kind: FurnitureKind }
  | { readonly type: "pickUp"; readonly piece: PlacedFurniture }
  | { readonly type: "point"; readonly at: Vec2 }
  | { readonly type: "leave" }
  | { readonly type: "turn" }
  | { readonly type: "drop" }
  | { readonly type: "putAway" }
  | { readonly type: "cancel" };

/** What a step of the shop writes to the crib. */
export type ShopCommit =
  | { readonly type: "place"; readonly piece: Omit<PlacedFurniture, "id"> }
  | { readonly type: "move"; readonly id: string; readonly setting: FurnitureSetting }
  | { readonly type: "remove"; readonly id: string };

/** The piece in hand, drawn where it would go, and why it can't if it can't. */
export type ShopGhost = Omit<PlacedFurniture, "id"> & { readonly misfit: Misfit | null };

export const idleShop: ShopState = { held: null, at: null };

/** How finely pieces line up: on a quarter-unit grid, so rows of them sit square. */
const snapStep = 0.25;

const snapped = ({ x, z }: Vec2): Vec2 => {
  return { x: Math.round(x / snapStep) * snapStep, z: Math.round(z / snapStep) * snapStep };
};

/** The piece in hand where the pointer is, or `null` with nothing in hand or nowhere to put it. */
export const ghostOf = ({ held, at }: ShopState, world: FurnitureWorld): ShopGhost | null => {
  if (held === null || at === null) {
    return null;
  }

  const spot = { id: held.id, kind: held.kind, at, rotation: held.rotation };

  return { kind: held.kind, at, rotation: held.rotation, misfit: misfitOf(spot, world) };
};

/** Putting the piece in hand down where the ghost stands, if it fits there. */
const dropped = (state: ShopState, world: FurnitureWorld): ShopCommit | null => {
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
 * One step of the shop: the state after `event`, and anything it writes to
 * the crib. Choosing from the shop or picking up a piece puts it in hand; it
 * follows the pointer, turns a quarter at a time, and goes down with a click
 * wherever it fits. Putting it away takes a placed piece out of the crib, or
 * puts a new one back on the shelf.
 */
export const shopStep = (
  state: ShopState,
  event: ShopEvent,
  world: FurnitureWorld,
): { readonly state: ShopState; readonly commit: ShopCommit | null } => {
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

/** What each reason a piece won't fit says to the player. */
const misfitNotes: Readonly<Record<Misfit, string>> = {
  "off the lot": "It has to go on the lot",
  "across a wall": "It won't fit across a wall",
  "on another piece": "Something's already there",
};

/** The tray's line for the shop: what to do next, or why the piece in hand won't go there. */
export const shopNote = (state: ShopState, world: FurnitureWorld): string => {
  const ghost = ghostOf(state, world);

  if (state.held === null) {
    return "Pick something from the shop, or click a piece to move it";
  }

  if (ghost?.misfit != null) {
    return misfitNotes[ghost.misfit];
  }

  return state.held.id === null
    ? "Click to put it down · R to turn"
    : "Click to put it down · R to turn · Delete to put it away";
};
