import { memo } from "react";

import type { Room } from "../../building/plan/rooms";
import { PatternMaterial } from "../../PatternMaterial/PatternMaterial";
import { sceneLevels } from "../../sceneLevels";
import { useSheetGeometry } from "../../useSheetGeometry";
import { floorColour } from "../wallLook";

type RoomFloorProps = {
  room: Room;
  /** How many rooms lie under this one, which lifts it just clear of them. */
  layer: number;
};

/**
 * The floor of an indoor area, filling whatever shape its walls enclose. A floor
 * is what tells inside from out at a glance, so it shows in every mode.
 */
export const RoomFloor = memo(({ room, layer }: RoomFloorProps) => {
  const geometry = useSheetGeometry(room.outline);

  return (
    <mesh
      geometry={geometry}
      name={room.id}
      position-y={sceneLevels.floor + layer * sceneLevels.floorStep}
      receiveShadow
      rotation-x={-Math.PI / 2}
    >
      <PatternMaterial color={floorColour} pattern="boards" />
    </mesh>
  );
});
