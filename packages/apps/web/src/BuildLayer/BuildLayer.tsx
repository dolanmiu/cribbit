import type { Lot } from "@cribbit/crib/ground";

import type { PlanPointerEvent } from "../building/mode/buildModeState";
import type { Anchor } from "../building/mode/snapping";
import { GroundPicker } from "../GroundPicker/GroundPicker";
import { LotPad } from "../LotPad/LotPad";
import { sceneInk } from "../sceneInk";
import { sceneLevels } from "../sceneLevels";

type BuildLayerProps = {
  lot: Lot;
  /** Where a wall would start or end, if one is being drawn. */
  marker: Anchor | null;
  onPointer: (event: PlanPointerEvent) => void;
};

/** A ring where a wall would end, filled in when the wall would join something there. */
const CursorMarker = ({ marker }: { marker: Anchor }) => {
  return (
    <group
      name={marker.joined ? "joined marker" : "cursor marker"}
      position={[marker.at.x, sceneLevels.marker, marker.at.z]}
      rotation-x={-Math.PI / 2}
    >
      <mesh>
        <ringGeometry args={[0.1, 0.17, 32]} />
        <meshBasicMaterial color={sceneInk} />
      </mesh>
      {marker.joined && (
        <mesh>
          <circleGeometry args={[0.06, 24]} />
          <meshBasicMaterial color={sceneInk} />
        </mesh>
      )}
    </group>
  );
};

/** The scene overlays that exist only in build mode: the lot pad, the cursor and the ground picker. */
export const BuildLayer = ({ lot, marker, onPointer }: BuildLayerProps) => {
  return (
    <group name="build layer">
      <LotPad lot={lot} />
      <GroundPicker onPointer={onPointer} />
      {marker !== null && <CursorMarker marker={marker} />}
    </group>
  );
};
