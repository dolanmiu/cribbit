import type { ThreeEvent } from "@react-three/fiber";

import type { PlanPointer, PlanPointerEvent } from "./building/mode/buildModeState";
import type { WallId } from "./building/plan/buildPlan";

type ScenePointer = ThreeEvent<PointerEvent>;

/**
 * Pointer handlers for anything build mode listens to: the ground, and standing
 * walls, which name themselves as `wall`. Each stops the event, so only the
 * nearest surface under the pointer reports it.
 */
export const planPointerHandlers = (
  onPointer: (event: PlanPointerEvent) => void,
  wall: WallId | null,
) => {
  const pointerOf = (event: ScenePointer): PlanPointer => ({
    at: { x: event.point.x, z: event.point.z },
    wall,
    shiftKey: event.shiftKey,
  });

  return {
    onPointerDown: (event: ScenePointer) => {
      event.stopPropagation();

      // Other buttons are left to the browser.
      if (event.button === 0) {
        onPointer({ type: "pointerDown", pointer: pointerOf(event) });
      }
    },
    onPointerMove: (event: ScenePointer) => {
      event.stopPropagation();
      onPointer({ type: "pointerMove", pointer: pointerOf(event) });
    },
    onPointerUp: (event: ScenePointer) => {
      event.stopPropagation();
      onPointer({ type: "pointerUp" });
    },
    onPointerLeave: () => onPointer({ type: "pointerLeave" }),
  };
};
