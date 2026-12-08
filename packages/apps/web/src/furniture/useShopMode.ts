import { useRef, useState } from "react";

import type { FurnitureKind } from "@cribbit/models";

import type { Lot } from "../building/lot/lot";
import type { PlanPointerEvent } from "../building/mode/buildModeState";
import type { BuildPlan } from "../building/plan/buildPlan";
import type { OpenCrib } from "../crib/cribSnapshot";
import type { PlacedFurniture } from "./footprint";
import type { FurnitureWorld } from "./furnitureFit";
import {
  ghostOf,
  type HeldPiece,
  idleShop,
  type ShopCommit,
  type ShopEvent,
  type ShopGhost,
  shopNote,
  shopStep,
} from "./shopMode";

/** Shop mode as the stage and the tray use it. */
export type ShopMode = {
  readonly held: HeldPiece | null;
  /** The piece in hand where it would go, drawn as a ghost. */
  readonly ghost: ShopGhost | null;
  /** The placed piece picked up to move, which stands in hand rather than where it was. */
  readonly lifted: string | null;
  readonly note: string;
  /** Ground pointer events while the shop is open, or `null` while it's closed. */
  readonly onPointer: ((event: PlanPointerEvent) => void) | null;
  /** Picks a placed piece up, while the shop is open with nothing in hand. */
  readonly onPickUp: ((piece: PlacedFurniture) => void) | null;
  readonly choose: (kind: FurnitureKind) => void;
  readonly turn: () => void;
  readonly putAway: () => void;
  readonly cancel: () => void;
};

/**
 * The ground's pointer, as the shop hears it: where it is, a click, or gone.
 * A click points there first, since a touch screen has no pointer to follow.
 */
const shopEventsOf = (event: PlanPointerEvent): ShopEvent[] => {
  switch (event.type) {
    case "pointerMove":
      return [{ type: "point", at: event.pointer.at }];
    case "pointerDown":
      return [{ type: "point", at: event.pointer.at }, { type: "drop" }];
    case "pointerLeave":
      return [{ type: "leave" }];
    case "pointerUp":
      return [];
  }
};

type FurnitureWrites = Pick<OpenCrib, "placeFurniture" | "moveFurniture" | "removeFurniture">;

/**
 * Runs shop mode over the stored crib: what's in hand, where it would go, and
 * the write each finished gesture makes. A piece put down shows at once,
 * because Firestore reports a write to its own listeners before the server
 * has it.
 */
export const useShopMode = (
  lot: Lot,
  active: boolean,
  crib: { readonly plan: BuildPlan; readonly furniture: readonly PlacedFurniture[] },
  writes: FurnitureWrites,
): ShopMode => {
  const [state, setState] = useState(idleShop);
  // Steps read the latest state and crib, so events arriving between renders build on each other.
  const world: FurnitureWorld = { lot, ...crib };
  const latest = useRef({ state, world, writes });

  latest.current = { ...latest.current, world, writes };

  const commit = (change: ShopCommit): void => {
    const { placeFurniture, moveFurniture, removeFurniture } = latest.current.writes;

    if (change.type === "place") {
      placeFurniture(change.piece);
    } else if (change.type === "move") {
      moveFurniture(change.id, change.setting);
    } else {
      removeFurniture(change.id);
    }
  };

  const send = (event: ShopEvent): void => {
    const step = shopStep(latest.current.state, event, latest.current.world);

    latest.current = { ...latest.current, state: step.state };
    setState(step.state);

    if (step.commit !== null) {
      commit(step.commit);
    }
  };

  const shown = active ? state : idleShop;

  return {
    held: shown.held,
    ghost: ghostOf(shown, world),
    lifted: shown.held?.id ?? null,
    note: shopNote(shown, world),
    onPointer: active ? (event) => shopEventsOf(event).forEach(send) : null,
    onPickUp: active && shown.held === null ? (piece) => send({ type: "pickUp", piece }) : null,
    choose: (kind) => send({ type: "choose", kind }),
    turn: () => send({ type: "turn" }),
    putAway: () => send({ type: "putAway" }),
    cancel: () => send({ type: "cancel" }),
  };
};
