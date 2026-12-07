import type { ThreeEvent } from "@react-three/fiber";

import type { WallEvent } from "../../building/mode/buildModeState";
import type { WallView } from "../../building/mode/wallViews";
import { placeSegment, wallSize } from "../wallGeometry";

type WallHitBoxProps = {
  view: WallView;
  onWallEvent: (event: WallEvent) => void;
};

/** Wider than the wall, so a diagonal seen almost edge-on is still easy to point at. */
const hitDepth = 0.45;

function stop(event: ThreeEvent<PointerEvent>) {
  event.stopPropagation();
}

/**
 * An invisible, generous target over a standing wall. It stops the pointer here so
 * the ground behind does not also react, and reports which wall is meant.
 */
export function WallHitBox({ view, onWallEvent }: WallHitBoxProps) {
  const placement = placeSegment(view.segment);

  return (
    <mesh
      name={`hit ${view.key}`}
      onClick={(event) => {
        event.stopPropagation();
        onWallEvent({ type: "clickWall", key: view.key });
      }}
      onPointerDown={stop}
      onPointerMove={stop}
      onPointerOut={() => onWallEvent({ type: "leaveWall", key: view.key })}
      onPointerOver={() => onWallEvent({ type: "hoverWall", key: view.key })}
      position={[placement.x, wallSize.height / 2, placement.z]}
      rotation-y={placement.angle}
      visible={false}
    >
      <boxGeometry args={[placement.length, wallSize.height + 0.1, hitDepth]} />
    </mesh>
  );
}
