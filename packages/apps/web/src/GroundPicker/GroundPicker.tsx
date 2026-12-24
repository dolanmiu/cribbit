import type { ThreeEvent } from "@react-three/fiber";
import { useRef } from "react";
import { BackSide } from "three";

import type { BuildPointer, BuildPointerEvent } from "../building/tools/buildState";

type GroundPickerProps = {
  readonly onPointer: (event: BuildPointerEvent) => void;
};

/** Far past everything in the scene, so there's something behind wherever the pointer goes. */
const reach = 380;

/** How far the pointer can slip, in pixels, and a press of the other button still be a click. */
const slip = 5;

const pointerOf = ({ ray, shiftKey }: ThreeEvent<PointerEvent>, erasing = false): BuildPointer => ({
  ray: {
    from: { x: ray.origin.x, y: ray.origin.y, z: ray.origin.z },
    way: { x: ray.direction.x, y: ray.direction.y, z: ray.direction.z },
  },
  erasing: erasing || shiftKey,
});

/**
 * An invisible shell round the meadow that hears the pointer wherever it is,
 * and passes on the line of sight through it. What that line meets is worked
 * out from the plan, so this stays a plain event source. A click of the other
 * button takes away, as in the building games people know; dragging with it
 * still turns the view.
 */
export const GroundPicker = ({ onPointer }: GroundPickerProps) => {
  const pressed = useRef<{ readonly x: number; readonly y: number } | null>(null);

  return (
    <mesh
      name="ground picker"
      onPointerDown={(event) => {
        if (event.button === 0) {
          onPointer({ type: "pointerDown", pointer: pointerOf(event) });
        } else if (event.button === 2) {
          pressed.current = { x: event.clientX, y: event.clientY };
        }
      }}
      onPointerLeave={() => onPointer({ type: "pointerLeave" })}
      onPointerMove={(event) => onPointer({ type: "pointerMove", pointer: pointerOf(event) })}
      onPointerUp={(event) => {
        const from = pressed.current;

        if (event.button === 2) {
          pressed.current = null;

          if (from === null || Math.hypot(event.clientX - from.x, event.clientY - from.y) > slip) {
            return;
          }

          onPointer({ type: "pointerDown", pointer: pointerOf(event, true) });
        }

        onPointer({ type: "pointerUp" });

        if (event.button === 2) {
          // The other button only ever takes one thing away, and leaves the tool as it was.
          onPointer({ type: "pointerMove", pointer: pointerOf(event) });
        }
      }}
      visible={false}
    >
      <sphereGeometry args={[reach, 24, 16]} />
      <meshBasicMaterial side={BackSide} />
    </mesh>
  );
};
