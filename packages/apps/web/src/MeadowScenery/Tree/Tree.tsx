import { IcosahedronGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { PatternMaterial } from "../../PatternMaterial/PatternMaterial";

/** A tree's boughs, as three round clumps leaning in on each other. */
const clumps = [
  { at: [0, 0.98, 0], size: 0.52 },
  { at: [0.24, 1.34, 0.1], size: 0.38 },
  { at: [-0.2, 1.46, -0.12], size: 0.36 },
] as const;

/** Every tree's crown is the same shape, so they share one, and each is drawn in one go. */
const crown = mergeGeometries(
  clumps.map(({ at: [x, y, z], size }) =>
    new IcosahedronGeometry(1, 2).scale(size, size, size).translate(x, y, z),
  ),
);

type TreeProps = {
  readonly position: readonly [number, number, number];
  readonly scale: number;
  readonly color: string;
};

/** A small garden tree, its round clumps clipped like the ones in a town square. */
export const Tree = ({ position, scale, color }: TreeProps) => {
  return (
    <group name="tree" position={position} scale={scale}>
      <mesh castShadow position={[0, 0.32, 0]}>
        <cylinderGeometry args={[0.08, 0.12, 0.7, 6]} />
        <meshToonMaterial color="#a8765a" />
      </mesh>
      <mesh castShadow dispose={null} geometry={crown} receiveShadow>
        <PatternMaterial color={color} pattern="leaves" />
      </mesh>
    </group>
  );
};
