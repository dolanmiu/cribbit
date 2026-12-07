import type { WallView } from "../../building/mode/wallViews";
import { placeSegment, wallBoxes, wallSize } from "../wallGeometry";
import { partDepths } from "../wallLook";
import { WallMaterial } from "../WallMaterial";

type WallPanelProps = {
  view: WallView;
};

/**
 * One tile of wall, with its fitting cut in, standing on its segment. Walls cast
 * shadows but, like the cottage, do not receive them, which would stripe their faces.
 */
export function WallPanel({ view }: WallPanelProps) {
  const placement = placeSegment(view.segment);
  const isSolid = view.tone === "solid";

  return (
    <group
      name={`wall ${view.key}`}
      position={[placement.x, 0, placement.z]}
      rotation-y={placement.angle}
    >
      {wallBoxes(placement.length, view.opening).map((box) => (
        <mesh
          castShadow={isSolid}
          key={`${box.part}-${box.along}-${box.up}`}
          name={box.part}
          position={[box.along, box.up, 0]}
        >
          <boxGeometry args={[box.length, box.height, wallSize.thickness * partDepths[box.part]]} />
          <WallMaterial part={box.part} tone={view.tone} />
        </mesh>
      ))}
    </group>
  );
}
