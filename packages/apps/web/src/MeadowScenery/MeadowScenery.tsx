import { memo } from "react";

import { Daylight } from "./Daylight/Daylight";
import {
  contourRings,
  flowerPositions,
  grassPatches,
  hills,
  meadowGround,
  pathStones,
  pond,
  treePositions,
} from "./sceneryLayout";

type MeadowSceneryProps = {
  /** The crib owner's time zone, whose day the light follows; `null` for this computer's own. */
  timeZone: string | null;
};

/**
 * The meadow itself: its light, ground and decorations. It's memoised, so
 * drawing walls, which updates on every pointer move, never redraws the
 * landscape, and only the light moves on with the hours.
 */
export const MeadowScenery = memo(({ timeZone }: MeadowSceneryProps) => {
  return (
    <group name="meadow">
      <Daylight timeZone={timeZone} />

      <mesh castShadow position={[0, -0.45, 0]} receiveShadow>
        <boxGeometry args={[meadowGround.width, 0.75, meadowGround.depth]} />
        <meshToonMaterial color="#98c28d" />
      </mesh>

      {grassPatches.map((patch) => (
        <mesh
          key={`${patch.x}-${patch.z}`}
          position={[patch.x, -0.015, patch.z]}
          scale={[patch.width, 0.035, patch.depth]}
        >
          <sphereGeometry args={[1, 16, 8]} />
          <meshToonMaterial color={patch.color} />
        </mesh>
      ))}

      {hills.map((hill) => (
        <mesh castShadow key={hill.position.join()} position={hill.position} scale={hill.scale}>
          <icosahedronGeometry args={[1, 1]} />
          <meshToonMaterial color={hill.color} />
        </mesh>
      ))}
      <mesh
        castShadow
        name="pond"
        position={[pond.at.x, pond.height, pond.at.z]}
        scale={[pond.radiusX, pond.height, pond.radiusZ]}
      >
        <sphereGeometry args={[1, 20, 12]} />
        <meshToonMaterial color="#8fc8d0" />
      </mesh>

      {contourRings.map((ring) => (
        <mesh
          key={ring.position.join()}
          position={ring.position}
          rotation-x={Math.PI / 2}
          scale={[ring.stretch, 1, 1]}
        >
          <torusGeometry args={[ring.radius, 0.025, 5, ring.segments]} />
          <meshBasicMaterial color={ring.color} opacity={ring.opacity} transparent />
        </mesh>
      ))}

      {treePositions.map((tree) => (
        <group
          key={`${tree.x}-${tree.z}`}
          position={[tree.x, -0.05, tree.z]}
          scale={tree.scale * 1.2}
        >
          <mesh castShadow position={[0, 0.38, 0]}>
            <cylinderGeometry args={[0.11, 0.16, 0.76, 6]} />
            <meshToonMaterial color="#c28e71" />
          </mesh>
          <mesh castShadow position={[0, 0.98, 0]}>
            <coneGeometry args={[0.58, 1.08, 7]} />
            <meshToonMaterial color={tree.color} />
          </mesh>
          <mesh castShadow position={[0, 1.48, 0]}>
            <coneGeometry args={[0.4, 0.82, 7]} />
            <meshToonMaterial color={tree.color} />
          </mesh>
        </group>
      ))}

      {pathStones.map((stone, index) => (
        <mesh
          castShadow
          key={`${stone.x}-${stone.z}`}
          position={[stone.x, -0.02, stone.z]}
          rotation-y={index * 0.16}
        >
          <cylinderGeometry args={[0.34, 0.39, 0.1, 8]} />
          <meshToonMaterial color="#e2c99e" />
        </mesh>
      ))}

      {flowerPositions.map((flower) => (
        <group key={`${flower.x}-${flower.z}`} position={[flower.x, 0.02, flower.z]}>
          <mesh position={[0, 0.2, 0]}>
            <cylinderGeometry args={[0.025, 0.035, 0.4, 5]} />
            <meshToonMaterial color="#6e9a76" />
          </mesh>
          <mesh position={[0, 0.42, 0]}>
            <sphereGeometry args={[0.17, 8, 6]} />
            <meshToonMaterial color={flower.color} />
          </mesh>
        </group>
      ))}
    </group>
  );
});
