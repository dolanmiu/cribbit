import type { ThreeEvent } from "@react-three/fiber";

import type { GroundPoint } from "../../building/grid/gridPoint";
import type { GroundEvent } from "../../building/mode/buildModeState";
import { buildLevels } from "../buildLevels";

type GroundPickerProps = {
  onGroundEvent: (event: GroundEvent) => void;
};

/** Far larger than the lot, so a drag that strays off it still has ground to report. */
const reach = 200;

function groundPoint(event: ThreeEvent<PointerEvent>): GroundPoint {
  return { x: event.point.x, z: event.point.z };
}

/**
 * An invisible floor that turns pointer gestures into ground events. Snapping and
 * clamping happen in build mode's reducer, so this stays a plain event source.
 */
export function GroundPicker({ onGroundEvent }: GroundPickerProps) {
  return (
    <mesh
      name="ground picker"
      onPointerDown={(event) => {
        if (event.button === 0) {
          onGroundEvent({ type: "pressGround", point: groundPoint(event) });
        }
      }}
      onPointerLeave={() => onGroundEvent({ type: "leaveGround" })}
      onPointerMove={(event) => onGroundEvent({ type: "hoverGround", point: groundPoint(event) })}
      onPointerUp={() => onGroundEvent({ type: "releaseGround" })}
      position-y={buildLevels.ground}
      rotation-x={-Math.PI / 2}
      visible={false}
    >
      <planeGeometry args={[reach, reach]} />
    </mesh>
  );
}
