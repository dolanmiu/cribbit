import { memo } from "react";

import {
  flowerPositions,
  gullPerches,
  hills,
  meadowGround,
  pathStones,
  shrubs,
  treePositions,
} from "@cribbit/crib/ground";

import { PatternMaterial } from "../PatternMaterial/PatternMaterial";
import { Daylight } from "./Daylight/Daylight";
import { Gull } from "./Gull/Gull";
import { Hill } from "./Hill/Hill";
import { landAt } from "./ovals";
import { Pond } from "./Pond/Pond";
import { Quay } from "./Quay/Quay";
import { Shrub } from "./Shrub/Shrub";
import { Tree } from "./Tree/Tree";

type MeadowSceneryProps = {
  /** The crib owner's time zone, whose day the light follows; `null` for this computer's own. */
  timeZone: string | null;
};

/**
 * The meadow itself: its light, the sea, and the island with its decorations.
 * It's memoised, so drawing walls, which updates on every pointer move, never
 * redraws the landscape, and only the light moves on with the hours.
 */
export const MeadowScenery = memo(({ timeZone }: MeadowSceneryProps) => {
  return (
    <>
      <Daylight timeZone={timeZone} />
      <group name="meadow">
        <Quay />

        <mesh position={[0, -0.45, 0]} receiveShadow>
          <boxGeometry args={[meadowGround.width, 0.75, meadowGround.depth]} />
          <PatternMaterial color="#9cbc68" pattern="grass" />
        </mesh>

        {hills.map((hill) => (
          <Hill hill={hill} key={hill.position.join()} />
        ))}
        <Pond />

        {treePositions.map((tree) => (
          <Tree
            color={tree.color}
            key={`${tree.x}-${tree.z}`}
            position={[tree.x, landAt(tree, -0.05), tree.z]}
            scale={tree.scale * 1.2}
          />
        ))}

        {pathStones.map((stone, index) => (
          <mesh
            castShadow
            key={`${stone.x}-${stone.z}`}
            position={[stone.x, -0.02, stone.z]}
            receiveShadow
            rotation-y={index * 0.16}
          >
            <cylinderGeometry args={[0.34, 0.39, 0.1, 8]} />
            <PatternMaterial color="#d3c1b0" pattern="paving" />
          </mesh>
        ))}

        {flowerPositions.map((flower) => (
          <group key={`${flower.x}-${flower.z}`} position={[flower.x, 0.02, flower.z]}>
            <mesh position={[0, 0.2, 0]}>
              <cylinderGeometry args={[0.025, 0.035, 0.4, 5]} />
              <meshToonMaterial color="#4f9150" />
            </mesh>
            <mesh castShadow position={[0, 0.42, 0]}>
              <sphereGeometry args={[0.17, 8, 6]} />
              <meshToonMaterial color={flower.color} />
            </mesh>
          </group>
        ))}

        {shrubs.map((shrub) => (
          <Shrub
            color={shrub.color}
            key={`${shrub.x}-${shrub.z}`}
            position={[shrub.x, landAt(shrub, -0.05), shrub.z]}
            size={shrub.size}
          />
        ))}

        {gullPerches.map((perch) => (
          <Gull
            facing={perch.facing}
            key={`${perch.x}-${perch.z}`}
            position={[perch.x, landAt(perch, 0), perch.z]}
          />
        ))}
      </group>
    </>
  );
});
