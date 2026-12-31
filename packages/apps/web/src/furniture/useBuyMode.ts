import { useRef, useState } from "react";

import type { PlacedFurniture } from "@punktown/crib/ground";
import type { FurnitureKind } from "@punktown/models";

import { downTo } from "../building/pick/prism";
import type { BuildPointerEvent } from "../building/tools/buildState";
import type { CribSnapshot, OpenCrib } from "../crib/cribSnapshot";
import { footOf } from "../town/size";
import {
  type BuyCommit,
  type BuyEvent,
  type BuyGhost,
  buyNote,
  buyStep,
  type BuyWorld,
  floorOf,
  ghostOf,
  type HeldPiece,
  idleBuy,
  topFloorOf,
} from "./buyMode";

/** Buy mode as the stage and the tray use it. */
export type BuyMode = {
  readonly held: HeldPiece | null;
  /** The piece in hand where it would go, drawn as a ghost. */
  readonly ghost: BuyGhost | null;
  /** The placed piece picked up to move, which stands in hand rather than where it was. */
  readonly lifted: string | null;
  readonly note: string;
  /** Ground pointer events in Buy mode, or `null` while it's closed. */
  readonly onPointer: ((event: BuildPointerEvent) => void) | null;
  /** Picks a placed piece up, in Buy mode with nothing in hand. */
  readonly onPickUp: ((piece: PlacedFurniture) => void) | null;
  /** The storey being furnished, and how high there is to go. */
  readonly floor: number;
  readonly topFloor: number;
  readonly goToFloor: (storey: number) => void;
  readonly choose: (kind: FurnitureKind) => void;
  readonly turn: () => void;
  readonly putAway: () => void;
  readonly cancel: () => void;
};

/**
 * The ground's pointer, as Buy mode hears it: where it is on the floor being
 * furnished, a click, or gone.
 * A click points there first, since a touch screen has no pointer to follow.
 */
const buyEventsOf = (event: BuildPointerEvent, floor: number): BuyEvent[] => {
  switch (event.type) {
    case "pointerMove":
    case "pointerDown": {
      const at = downTo(event.pointer.ray, footOf(floor));

      if (at === null) {
        return [{ type: "leave" }];
      }

      return [
        { type: "point", at },
        ...(event.type === "pointerDown" ? [{ type: "drop" as const }] : []),
      ];
    }
    case "pointerLeave":
      return [{ type: "leave" }];
    case "pointerUp":
      return [];
  }
};

type FurnitureWrites = Pick<OpenCrib, "placeFurniture" | "moveFurniture" | "removeFurniture">;

/**
 * Runs Buy mode over the stored crib: what's in hand, where it would go, and
 * the write each finished gesture makes. A piece put down shows at once,
 * because Firestore reports a write to its own listeners before the server
 * has it.
 */
export const useBuyMode = (
  active: boolean,
  crib: Pick<CribSnapshot, "home" | "furniture" | "purse" | "tallies">,
  writes: FurnitureWrites,
): BuyMode => {
  const [state, setState] = useState(idleBuy);
  // Steps read the latest state and crib, so events arriving between renders build on each other.
  const { home, furniture, purse, tallies } = crib;
  const world: BuyWorld = { home, furniture, acorns: purse.acorns, tallies };
  const latest = useRef({ state, world, writes });

  latest.current = { ...latest.current, world, writes };

  const commit = (change: BuyCommit): void => {
    const { placeFurniture, moveFurniture, removeFurniture } = latest.current.writes;

    if (change.type === "place") {
      placeFurniture(change.piece);
    } else if (change.type === "move") {
      moveFurniture(change.id, change.setting);
    } else {
      removeFurniture(change.id);
    }
  };

  const send = (event: BuyEvent): void => {
    const step = buyStep(latest.current.state, event, latest.current.world);

    latest.current = { ...latest.current, state: step.state };
    setState(step.state);

    if (step.commit !== null) {
      commit(step.commit);
    }
  };

  const shown = active ? state : idleBuy;
  const floor = floorOf(shown, world);

  return {
    held: shown.held,
    ghost: ghostOf(shown, world),
    lifted: shown.held?.id ?? null,
    note: buyNote(shown, world),
    onPointer: active ? (event) => buyEventsOf(event, floor).forEach(send) : null,
    onPickUp: active && shown.held === null ? (piece) => send({ type: "pickUp", piece }) : null,
    floor,
    topFloor: topFloorOf(world),
    goToFloor: (storey) => send({ type: "goToFloor", storey }),
    choose: (kind) => send({ type: "choose", kind }),
    turn: () => send({ type: "turn" }),
    putAway: () => send({ type: "putAway" }),
    cancel: () => send({ type: "cancel" }),
  };
};
