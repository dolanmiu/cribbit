import { memo } from "react";

import { Bunny } from "./Bunny/Bunny";
import { Cottage } from "./Cottage/Cottage";
import {
  contourRings,
  flowerPositions,
  grassPatches,
  hills,
  pathStones,
  treePositions,
} from "./sceneryLayout";

/**
 * The meadow itself: lights, ground and decorations. It owns no state and is
 * memoised, so drawing walls, which updates on every pointer move, never
 * redraws the landscape.
 */
export const MeadowScenery = memo(function MeadowScenery() {
  return (
    <group name="meadow">
      <color args={["#d7e9e9"]} attach="background" />
      <fog args={["#d7e9e9", 30, 65]} attach="fog" />
      <ambientLight intensity={1.05} />
      <directionalLight castShadow intensity={1.8} position={[-6, 14, 9]} />

      <mesh position={[0, -1.05, 0]} receiveShadow rotation-x={-Math.PI / 2}>
        <planeGeometry args={[100, 100]} />
        <meshToonMaterial color="#b9dce0" />
      </mesh>

      <mesh castShadow position={[0, -0.45, 0]} receiveShadow>
        <boxGeometry args={[28, 0.75, 20]} />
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
      <mesh castShadow position={[2.8, 0.14, -5.3]} scale={[2.8, 0.14, 1.65]}>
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

      <Cottage />
      <Bunny />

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
