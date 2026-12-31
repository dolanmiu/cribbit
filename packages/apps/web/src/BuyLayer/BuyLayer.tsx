import { householdScale, storeyOf } from "@punktown/crib/ground";

import type { BuildPointerEvent } from "../building/tools/buildState";
import type { BuyGhost } from "../furniture/buyMode";
import { FurnitureModel } from "../FurnitureModel/FurnitureModel";
import { PaintAs } from "../FurnitureModel/Paint";
import { GroundPicker } from "../GroundPicker/GroundPicker";
import { sceneLevels } from "../sceneLevels";
import { footOf } from "../town/size";

type BuyLayerProps = {
  readonly ghost: BuyGhost | null;
  readonly onPointer: (event: BuildPointerEvent) => void;
};

/**
 * The scene overlays that exist only in Buy mode: the ground picker, and the
 * piece in hand as a ghost where it would go,
 * sage where it fits and terracotta where it doesn't.
 */
export const BuyLayer = ({ ghost, onPointer }: BuyLayerProps) => {
  return (
    <group name="buy layer">
      <GroundPicker onPointer={onPointer} />
      {ghost !== null && (
        <group
          name={ghost.misfit === null ? "ghost fits" : "ghost blocked"}
          position={[ghost.at.x, footOf(storeyOf(ghost)) + sceneLevels.furniture, ghost.at.z]}
          rotation-y={ghost.rotation}
          scale={householdScale}
        >
          <PaintAs tone={ghost.misfit === null ? "add" : "blocked"}>
            <FurnitureModel kind={ghost.kind} />
          </PaintAs>
        </group>
      )}
    </group>
  );
};
