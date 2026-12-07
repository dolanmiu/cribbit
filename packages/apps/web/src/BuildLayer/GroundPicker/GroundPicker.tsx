import type { PlanPointerEvent } from "../../building/mode/buildModeState";
import { planPointerHandlers } from "../../planPointer";
import { sceneLevels } from "../../sceneLevels";

type GroundPickerProps = {
  onPointer: (event: PlanPointerEvent) => void;
};

/** Far larger than the lot, so a drag that strays off it still has ground to report. */
const reach = 200;

/**
 * An invisible floor that turns pointer gestures into plan events. Snapping and
 * clamping happen in build mode's reducer, so this stays a plain event source.
 */
export function GroundPicker({ onPointer }: GroundPickerProps) {
  return (
    <mesh
      name="ground picker"
      position-y={sceneLevels.ground}
      rotation-x={-Math.PI / 2}
      visible={false}
      {...planPointerHandlers(onPointer, null)}
    >
      <planeGeometry args={[reach, reach]} />
    </mesh>
  );
}
