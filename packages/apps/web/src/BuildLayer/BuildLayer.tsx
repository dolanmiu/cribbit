import type { GridPoint } from "../building/grid/gridPoint";
import type { Lot } from "../building/grid/lot";
import type { GroundEvent } from "../building/mode/buildModeState";
import { buildLevels } from "./buildLevels";
import { GroundPicker } from "./GroundPicker/GroundPicker";
import { LotGrid } from "./LotGrid/LotGrid";

type BuildLayerProps = {
  lot: Lot;
  /** The corner a run starts or ends at, if the pointer is on the ground. */
  marker: GridPoint | null;
  onGroundEvent: (event: GroundEvent) => void;
};

function CornerMarker({ point }: { point: GridPoint }) {
  return (
    <mesh
      name="corner marker"
      position={[point.x, buildLevels.marker, point.z]}
      rotation-x={-Math.PI / 2}
    >
      <ringGeometry args={[0.09, 0.17, 24]} />
      <meshBasicMaterial color="#46604e" />
    </mesh>
  );
}

/** The scene overlays that exist only in build mode: the grid, its cursor and the ground picker. */
export function BuildLayer({ lot, marker, onGroundEvent }: BuildLayerProps) {
  return (
    <group name="build layer">
      <LotGrid lot={lot} />
      <GroundPicker onGroundEvent={onGroundEvent} />
      {marker !== null && <CornerMarker point={marker} />}
    </group>
  );
}
