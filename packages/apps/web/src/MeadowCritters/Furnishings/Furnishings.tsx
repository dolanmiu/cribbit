import type { ThreeEvent } from "@react-three/fiber";
import { memo } from "react";

import { boardOf, type Boards, furnitureSpecs, type Sheet, sheetsIn } from "@cribbit/crib";
import type { StoredHook } from "@cribbit/crib/firestore";

import type { PlacedFurniture } from "../../furniture/footprint";
import { FurnitureModel } from "../../FurnitureModel/FurnitureModel";
import type { TankLook } from "../../FurnitureModel/TankPieces/tankLook";
import { sceneLevels } from "../../sceneLevels";
import { ChosenRing } from "./ChosenRing";

type FurnishingsProps = {
  readonly furniture: readonly PlacedFurniture[];
  /** A piece picked up to move, drawn in hand rather than where it stood. */
  readonly lifted: string | null;
  /**
   * What clicking a piece does: picks it up in Buy mode with
   * nothing in hand, or opens its card in Live. `null` where it does nothing.
   */
  readonly onPiece: ((piece: PlacedFurniture) => void) | null;
  /** The piece whose card is open, ringed on the ground so it's clear which. */
  readonly chosen: string | null;
  /** The pieces critters are using, which some show: a book out, a lamp lit. */
  readonly busy: ReadonlySet<string>;
  /** What agents have wired the pieces' hooks up to show. */
  readonly hooks: readonly StoredHook[];
  /** The kanban boards agents keep, which their pieces show. */
  readonly boards: Boards;
  /** The sheets agents keep, whose diagrams whiteboards show. */
  readonly sheets: readonly Sheet[];
  /** How well kept each tank looks, by piece. */
  readonly tanks: ReadonlyMap<string, TankLook>;
};

/** What `piece`'s hooks show, by hook. */
const showsOn = (piece: PlacedFurniture, hooks: readonly StoredHook[]): Record<string, string> => {
  return Object.fromEntries(
    hooks
      .filter(({ furnitureId }) => furnitureId === piece.id)
      .map(({ hook, value }) => [hook, value]),
  );
};

/**
 * Every piece of furniture standing in the crib, drawn in every mode on top
 * of any floor beneath it, each showing when a critter is using it and
 * whatever agents have wired its hooks up to or keep on it, and each tank
 * how well it has been kept. Clicking a piece picks it up
 * in Buy mode, or opens its card in Live.
 */
export const Furnishings = memo(
  ({
    furniture,
    lifted,
    onPiece,
    chosen,
    busy,
    hooks,
    boards,
    sheets,
    tanks,
  }: FurnishingsProps) => {
    return (
      <group name="furnishings" position-y={sceneLevels.furniture}>
        {furniture
          .filter(({ id }) => id !== lifted)
          .map((piece) => (
            <group
              key={piece.id}
              name={`furniture ${piece.id}`}
              position={[piece.at.x, 0, piece.at.z]}
              rotation-y={piece.rotation}
              {...(onPiece === null
                ? {}
                : {
                    onPointerDown: (event: ThreeEvent<PointerEvent>) => {
                      event.stopPropagation();

                      if (event.button === 0) {
                        onPiece(piece);
                      }
                    },
                  })}
            >
              {piece.id === chosen && <ChosenRing kind={piece.kind} />}
              <FurnitureModel
                board={
                  furnitureSpecs[piece.kind].keeps === "board" ? boardOf(piece.id, boards) : null
                }
                busy={busy.has(piece.id)}
                diagrams={
                  furnitureSpecs[piece.kind].keeps === "diagrams"
                    ? sheetsIn(piece.id, sheets)
                    : null
                }
                kind={piece.kind}
                shows={showsOn(piece, hooks)}
                tank={tanks.get(piece.id) ?? null}
              />
            </group>
          ))}
      </group>
    );
  },
);
