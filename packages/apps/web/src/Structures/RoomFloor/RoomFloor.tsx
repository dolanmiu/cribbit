import { memo, useEffect, useMemo } from "react";
import { Shape, ShapeGeometry, Vector2 } from "three";

import type { Room } from "../../building/plan/rooms";
import { sceneLevels } from "../../sceneLevels";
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
export const RoomFloor = memo(function RoomFloor({ room, layer }: RoomFloorProps) {
  const geometry = useMemo(
    // The shape is drawn in x–y and laid flat, which turns its y into -z.
    () => new ShapeGeometry(new Shape(room.outline.map((point) => new Vector2(point.x, -point.z)))),
    [room.outline],
  );

  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <mesh
      geometry={geometry}
      name={room.id}
      position-y={sceneLevels.floor + layer * sceneLevels.floorStep}
      receiveShadow
      rotation-x={-Math.PI / 2}
    >
      <meshToonMaterial color={floorColour} />
    </mesh>
  );
});
