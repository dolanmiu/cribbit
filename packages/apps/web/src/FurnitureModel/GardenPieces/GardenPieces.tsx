import { furnitureSpecs } from "@cribbit/crib";

import { Paint } from "../Paint";
import { furnitureColours as colours } from "../palette";

/** Where the plant's leaves sit, and how each leans, so it looks grown rather than placed. */
const leaves: readonly (readonly [number, number, number])[] = [
  [0, 0, 0],
  [2.1, 0.5, -0.05],
  [4.2, 0.45, -0.08],
  [1, 0.55, -0.12],
  [3.2, 0.5, -0.1],
  [5.3, 0.55, -0.06],
];

/** A leafy plant in a terracotta pot. */
export function PottedPlant() {
  const { width } = furnitureSpecs["potted-plant"];

  return (
    <group name="potted plant">
      <mesh castShadow position={[0, 0.13, 0]} receiveShadow>
        <cylinderGeometry args={[width / 2 - 0.04, width / 2 - 0.09, 0.26, 12]} />
        <Paint color={colours.terracotta} />
      </mesh>
      {leaves.map(([turn, lean, drop]) => (
        <mesh
          castShadow
          key={turn}
          position={[Math.sin(turn) * lean * 0.18, 0.42 + drop, Math.cos(turn) * lean * 0.18]}
          rotation={[Math.cos(turn) * lean, 0, -Math.sin(turn) * lean]}
          scale={[0.7, 1, 0.7]}
        >
          <coneGeometry args={[0.09, 0.36, 6]} />
          <Paint color={turn % 2 < 1 ? colours.sage : colours.leaf} />
        </mesh>
      ))}
    </group>
  );
}

/** A round lilac rug with a paper ring, laid flat, that critters walk over. */
export function Rug() {
  const { width, depth } = furnitureSpecs.rug;

  return (
    <group name="rug">
      <mesh
        position={[0, 0.012, 0]}
        receiveShadow
        rotation-x={-Math.PI / 2}
        scale={[width / 2, depth / 2, 1]}
      >
        <circleGeometry args={[1, 32]} />
        <Paint color={colours.lilac} />
      </mesh>
      <mesh position={[0, 0.014, 0]} rotation-x={-Math.PI / 2} scale={[width / 2, depth / 2, 1]}>
        <ringGeometry args={[0.62, 0.7, 32]} />
        <Paint color={colours.paper} />
      </mesh>
    </group>
  );
}
