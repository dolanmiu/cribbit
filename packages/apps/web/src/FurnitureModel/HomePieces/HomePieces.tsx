import { furnitureSpecs } from "@punktown/crib";

import { Paint } from "../Paint";
import { furnitureColours as colours } from "../palette";

/** A bowl of berries, as the picnic table has, for a table to hold. */
const Berries = ({ y }: { readonly y: number }) => {
  return (
    <group position={[0, y, 0]}>
      <mesh>
        <cylinderGeometry args={[0.11, 0.07, 0.07, 10]} />
        <Paint color={colours.paper} />
      </mesh>
      {[-0.04, 0.03, 0.07].map((offset) => (
        <mesh key={offset} position={[offset, 0.06, offset * 0.8]}>
          <sphereGeometry args={[0.035, 8, 6]} />
          <Paint color={colours.terracotta} />
        </mesh>
      ))}
    </group>
  );
};

/** A low bed, open at the foot, with a lilac blanket and a pillow at its head. */
export const Bed = () => {
  const { width, depth } = furnitureSpecs.bed;

  return (
    <group name="bed">
      <mesh castShadow position={[0, 0.06, 0]} receiveShadow>
        <boxGeometry args={[width, 0.12, depth]} />
        <Paint color={colours.darkWood} />
      </mesh>
      <mesh position={[0, 0.16, 0]}>
        <boxGeometry args={[width - 0.06, 0.08, depth - 0.06]} />
        <Paint color={colours.paper} />
      </mesh>
      <mesh position={[0, 0.21, depth * 0.12]}>
        <boxGeometry args={[width - 0.04, 0.04, depth * 0.7]} />
        <Paint color={colours.lilac} />
      </mesh>
      <mesh position={[0, 0.24, -depth / 2 + 0.17]} scale={[1, 0.45, 0.6]}>
        <sphereGeometry args={[0.24, 12, 8]} />
        <Paint color={colours.butter} />
      </mesh>
      <mesh castShadow position={[0, 0.3, -depth / 2 + 0.03]}>
        <boxGeometry args={[width, 0.36, 0.06]} />
        <Paint color={colours.wood} />
      </mesh>
    </group>
  );
};

/** A little round table on one leg, with a bowl of berries. */
export const SnackTable = () => {
  const { width } = furnitureSpecs["snack-table"];

  return (
    <group name="snack table">
      <mesh castShadow position={[0, 0.45, 0]} receiveShadow>
        <cylinderGeometry args={[width / 2 - 0.02, width / 2 - 0.02, 0.05, 16]} />
        <Paint color={colours.wood} />
      </mesh>
      <mesh castShadow position={[0, 0.22, 0]}>
        <cylinderGeometry args={[0.04, 0.12, 0.44, 8]} />
        <Paint color={colours.darkWood} />
      </mesh>
      <Berries y={0.51} />
    </group>
  );
};

/** A deep pink armchair, open at the front for a critter to sit in. */
export const Armchair = () => {
  const { width, depth } = furnitureSpecs.armchair;

  return (
    <group name="armchair">
      <mesh castShadow position={[0, 0.14, 0.04]} receiveShadow>
        <boxGeometry args={[width - 0.16, 0.2, depth - 0.12]} />
        <Paint color={colours.pink} />
      </mesh>
      <mesh castShadow position={[0, 0.36, -depth / 2 + 0.07]}>
        <boxGeometry args={[width, 0.56, 0.14]} />
        <Paint color={colours.pink} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh castShadow key={side} position={[(side * (width - 0.08)) / 2, 0.22, 0]}>
          <boxGeometry args={[0.08, 0.32, depth]} />
          <Paint color={colours.terracotta} />
        </mesh>
      ))}
    </group>
  );
};

/** A terracotta chest with its lid up, a ball and a block on top. */
export const ToyChest = () => {
  const { width, depth } = furnitureSpecs["toy-chest"];

  return (
    <group name="toy chest">
      <mesh castShadow position={[0, 0.18, 0]} receiveShadow>
        <boxGeometry args={[width, 0.36, depth]} />
        <Paint color={colours.terracotta} />
      </mesh>
      <mesh castShadow position={[0, 0.42, -depth / 2 - 0.02]} rotation-x={-0.5}>
        <boxGeometry args={[width, 0.04, depth * 0.6]} />
        <Paint color={colours.darkWood} />
      </mesh>
      <mesh position={[-0.12, 0.4, 0.04]}>
        <sphereGeometry args={[0.08, 10, 8]} />
        <Paint color={colours.butter} />
      </mesh>
      <mesh position={[0.15, 0.39, 0.02]} rotation-y={0.5}>
        <boxGeometry args={[0.1, 0.1, 0.1]} />
        <Paint color={colours.glass} />
      </mesh>
    </group>
  );
};

/** A low round table with a teapot and two cups, to gather round. */
export const TeaTable = () => {
  const { width } = furnitureSpecs["tea-table"];

  return (
    <group name="tea table">
      <mesh castShadow position={[0, 0.28, 0]} receiveShadow>
        <cylinderGeometry args={[width / 2 - 0.02, width / 2 - 0.02, 0.05, 18]} />
        <Paint color={colours.wood} />
      </mesh>
      {[0, (2 * Math.PI) / 3, (4 * Math.PI) / 3].map((turn) => (
        <mesh castShadow key={turn} position={[Math.sin(turn) * 0.25, 0.13, Math.cos(turn) * 0.25]}>
          <boxGeometry args={[0.05, 0.26, 0.05]} />
          <Paint color={colours.darkWood} />
        </mesh>
      ))}
      <mesh position={[0, 0.38, 0]} scale={[1, 0.85, 1]}>
        <sphereGeometry args={[0.09, 10, 8]} />
        <Paint color={colours.pink} />
      </mesh>
      {[
        [0.2, 0.1],
        [-0.18, 0.14],
      ].map(([x, z]) => (
        <mesh key={x} position={[x, 0.33, z]}>
          <cylinderGeometry args={[0.04, 0.03, 0.06, 8]} />
          <Paint color={colours.paper} />
        </mesh>
      ))}
    </group>
  );
};

/** A squashy sage sofa for two, a cushion each and a butter pillow, open at the front to sit on. */
export const Sofa = () => {
  const { width, depth } = furnitureSpecs.sofa;

  return (
    <group name="sofa">
      <mesh castShadow position={[0, 0.09, 0.02]} receiveShadow>
        <boxGeometry args={[width - 0.16, 0.14, depth - 0.08]} />
        <Paint color={colours.sofa} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh castShadow key={side} position={[side * 0.33, 0.2, 0.06]}>
          <boxGeometry args={[0.62, 0.09, depth - 0.24]} />
          <Paint color={colours.cushion} />
        </mesh>
      ))}
      <mesh castShadow position={[0, 0.34, -depth / 2 + 0.09]}>
        <boxGeometry args={[width, 0.58, 0.18]} />
        <Paint color={colours.sofa} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh castShadow key={side} position={[(side * (width - 0.1)) / 2, 0.22, 0]}>
          <boxGeometry args={[0.1, 0.34, depth]} />
          <Paint color={colours.sofa} />
        </mesh>
      ))}
      <mesh
        position={[-width / 2 + 0.2, 0.36, -depth / 2 + 0.24]}
        rotation-z={0.3}
        scale={[1, 0.9, 0.45]}
      >
        <sphereGeometry args={[0.13, 10, 8]} />
        <Paint color={colours.butter} />
      </mesh>
    </group>
  );
};

/** A squashy butter beanbag to sink into. */
export const Beanbag = () => {
  const { width } = furnitureSpecs.beanbag;

  return (
    <group name="beanbag">
      <mesh castShadow position={[0, 0.15, 0]} receiveShadow scale={[1, 0.55, 1]}>
        <sphereGeometry args={[width / 2, 14, 10]} />
        <Paint color={colours.butter} />
      </mesh>
    </group>
  );
};
