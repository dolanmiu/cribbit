import { pathLength } from "../../building/geometry/polyline";
import { pondBeach } from "../../critters/places/needSpots";
import { PatternMaterial } from "../../PatternMaterial/PatternMaterial";
import { useRibbonGeometry } from "../../ribbon/useRibbonGeometry";
import { ovalPath } from "../ovals";
import { pond } from "../sceneryLayout";

const rimWidth = 0.24;

/** Which way the beach lies from the pond's middle, and how much of the rim is left open for it. */
const beachAngle = Math.atan2(
  (pondBeach.at.z - pond.at.z) / pond.radiusZ,
  (pondBeach.at.x - pond.at.x) / pond.radiusX,
);
const beachPart = (pondBeach.reach * 2) / pond.radiusX;

/** The rim runs all the way round from one side of the beach to the other. */
const rim = ovalPath(
  pond.at,
  pond.radiusX + rimWidth / 2 - 0.04,
  pond.radiusZ + rimWidth / 2 - 0.04,
  beachAngle + beachPart / 2,
  2 * Math.PI - beachPart,
);
const rimLength = pathLength(rim);

/** The pond, a lens of water in a stone rim, left open where the lawn slopes in and critters wade. */
export const Pond = () => {
  const geometry = useRibbonGeometry(rim, [0, rimLength], [-0.1, pond.height + 0.05], rimWidth);

  return (
    <group name="pond">
      <mesh
        position={[pond.at.x, pond.height, pond.at.z]}
        receiveShadow
        scale={[pond.radiusX, pond.height, pond.radiusZ]}
      >
        <sphereGeometry args={[1, 36, 12]} />
        <PatternMaterial color="#4fb3c4" pattern="water" />
      </mesh>
      <mesh castShadow geometry={geometry} receiveShadow>
        <PatternMaterial color="#c9b8a4" pattern="brick" />
      </mesh>
    </group>
  );
};
