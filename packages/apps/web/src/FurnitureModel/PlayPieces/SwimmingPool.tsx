import { furnitureSpecs } from "@punktown/crib";

import { Paint } from "../Paint";
import { furnitureColours as colours } from "../palette";

const { width, depth } = furnitureSpecs["swimming-pool"];

/** How wide the pool's stone edge is, and how high it stands off the lawn. */
const edge = 0.14;
const edgeHeight = 0.06;

/**
 * How high the pool's water comes: just above the lawn, since the pool is
 * sunk into it, so a critter swimming sinks below it to its shoulders and
 * ripples spread out on top.
 */
export const poolWater = 0.04;

/** A float ring bobbing on the water, pink and white. */
const FloatRing = ({ x, z }: { readonly x: number; readonly z: number }) => {
  return (
    <group position={[x, poolWater + 0.02, z]} rotation-x={-Math.PI / 2}>
      {[0, 1, 2, 3].map((quarter) => (
        <mesh key={quarter} rotation-z={(quarter * Math.PI) / 2}>
          <torusGeometry args={[0.15, 0.05, 8, 8, Math.PI / 2]} />
          <Paint color={quarter % 2 === 0 ? colours.pink : colours.paper} />
        </mesh>
      ))}
    </group>
  );
};

/** A ladder's two brass rails, curving over the back edge and down into the water. */
const Ladder = ({ x }: { readonly x: number }) => {
  return (
    <group name="ladder" position={[x, edgeHeight, -depth / 2 + edge / 2]}>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 0.14, 0, 0]} rotation-y={Math.PI / 2}>
          <torusGeometry args={[0.13, 0.018, 6, 10, Math.PI]} />
          <Paint color={colours.brass} />
        </mesh>
      ))}
    </group>
  );
};

/**
 * A swimming pool sunk into the lawn, ringed with a pale stone edge, its
 * water tiled blue underneath, with a ladder over the back edge and a float
 * ring drifting on it. A critter steps in over the low front edge and sinks
 * to its shoulders to swim.
 */
export const SwimmingPool = () => {
  return (
    <group name="swimming pool">
      <mesh name="water" position={[0, poolWater, 0]} receiveShadow rotation-x={-Math.PI / 2}>
        <planeGeometry args={[width - edge, depth - edge]} />
        <Paint color={colours.poolWater} />
      </mesh>
      {[-1, 1].map((end) => (
        <group key={end}>
          <mesh position={[0, edgeHeight / 2, end * (depth / 2 - edge / 2)]} receiveShadow>
            <boxGeometry args={[width, edgeHeight, edge]} />
            <Paint color={colours.porcelain} />
          </mesh>
          <mesh position={[end * (width / 2 - edge / 2), edgeHeight / 2, 0]} receiveShadow>
            <boxGeometry args={[edge, edgeHeight, depth]} />
            <Paint color={colours.porcelain} />
          </mesh>
          <mesh
            position={[0, poolWater + 0.002, end * (depth / 2 - edge - 0.03)]}
            rotation-x={-Math.PI / 2}
          >
            <planeGeometry args={[width - edge * 2, 0.04]} />
            <Paint color={colours.poolTile} />
          </mesh>
        </group>
      ))}
      <Ladder x={width * 0.3} />
      <FloatRing x={-width * 0.22} z={-depth * 0.12} />
    </group>
  );
};
