import type { Lot } from "../building/lot/lot";
import type { PlanPointerEvent } from "../building/mode/buildModeState";
import type { ShopGhost } from "../furniture/shopMode";
import { FurnitureModel } from "../FurnitureModel/FurnitureModel";
import { PaintAs } from "../FurnitureModel/Paint";
import { GroundPicker } from "../GroundPicker/GroundPicker";
import { LotPad } from "../LotPad/LotPad";
import { sceneLevels } from "../sceneLevels";

type ShopLayerProps = {
  readonly lot: Lot;
  readonly ghost: ShopGhost | null;
  readonly onPointer: (event: PlanPointerEvent) => void;
};

/**
 * The scene overlays that exist only while the shop is open: the lot pad,
 * the ground picker, and the piece in hand as a ghost where it would go,
 * sage where it fits and terracotta where it doesn't.
 */
export const ShopLayer = ({ lot, ghost, onPointer }: ShopLayerProps) => {
  return (
    <group name="shop layer">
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
