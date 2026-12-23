import type { Lot } from "@cribbit/crib/ground";

import type { PlanPointerEvent } from "../building/mode/buildModeState";
import type { BuyGhost } from "../furniture/buyMode";
import { FurnitureModel } from "../FurnitureModel/FurnitureModel";
import { PaintAs } from "../FurnitureModel/Paint";
import { GroundPicker } from "../GroundPicker/GroundPicker";
import { LotPad } from "../LotPad/LotPad";
import { sceneLevels } from "../sceneLevels";

type BuyLayerProps = {
  readonly lot: Lot;
  readonly ghost: BuyGhost | null;
  readonly onPointer: (event: PlanPointerEvent) => void;
};

/**
 * The scene overlays that exist only in Buy mode: the lot pad,
 * the ground picker, and the piece in hand as a ghost where it would go,
 * sage where it fits and terracotta where it doesn't.
 */
export const BuyLayer = ({ lot, ghost, onPointer }: BuyLayerProps) => {
  return (
    <group name="buy layer">
      <LotPad lot={lot} />
      <GroundPicker onPointer={onPointer} />
      {ghost !== null && (
        <group
          name={ghost.misfit === null ? "ghost fits" : "ghost blocked"}
          position={[ghost.at.x, sceneLevels.furniture, ghost.at.z]}
          rotation-y={ghost.rotation}
        >
          <PaintAs tone={ghost.misfit === null ? "add" : "blocked"}>
            <FurnitureModel kind={ghost.kind} />
          </PaintAs>
        </group>
      )}
    </group>
  );
};
