import type { ThreeEvent } from "@react-three/fiber";

import type { PlacedFurniture } from "../furniture/footprint";
import { FurnitureModel } from "../FurnitureModel/FurnitureModel";
import { sceneLevels } from "../sceneLevels";

type FurnishingsProps = {
  readonly furniture: readonly PlacedFurniture[];
  /** A piece picked up to move, drawn in hand rather than where it stood. */
  readonly lifted: string | null;
  /** Picks a piece up, while the shop is open with nothing in hand. */
  readonly onPickUp: ((piece: PlacedFurniture) => void) | null;
};

/**
 * Every piece of furniture standing in the crib, drawn in every mode on top
 * of any floor beneath it. While the shop is open with nothing in hand,
 * clicking a piece picks it up.
 */
export function Furnishings({ furniture, lifted, onPickUp }: FurnishingsProps) {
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
            {...(onPickUp === null
              ? {}
              : {
                  onPointerDown: (event: ThreeEvent<PointerEvent>) => {
                    event.stopPropagation();

                    if (event.button === 0) {
                      onPickUp(piece);
                    }
                  },
                })}
          >
            <FurnitureModel kind={piece.kind} />
          </group>
        ))}
    </group>
  );
}
