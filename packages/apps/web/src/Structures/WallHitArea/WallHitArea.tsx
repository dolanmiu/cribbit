import { pathLength } from "../../building/geometry/polyline";
import type { PlanPointerEvent } from "../../building/mode/buildModeState";
import type { WallView } from "../../building/mode/planViews";
import { planPointerHandlers } from "../../planPointer";
import { useRibbonGeometry } from "../../ribbon/useRibbonGeometry";
import { wallSize } from "../wallGeometry";

type WallHitAreaProps = {
  view: WallView;
  onPointer: (event: PlanPointerEvent) => void;
};

/** Thicker than the wall, so a wall seen almost edge-on is still easy to point at. */
const hitWidth = 0.45;

/**
 * An invisible, generous target over a standing wall that reports which wall the
 * pointer is on, so fittings and removal know their wall and drawing can join it.
 */
export const WallHitArea = ({ view, onPointer }: WallHitAreaProps) => {
  const geometry = useRibbonGeometry(
    view.path,
    [0, pathLength(view.path)],
    [0, wallSize.height + 0.1],
    hitWidth,
  );

  return (
    <mesh
      geometry={geometry}
      name={`hit ${view.id}`}
      visible={false}
      {...planPointerHandlers(onPointer, view.id)}
    />
  );
};
