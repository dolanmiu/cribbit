import { PatternMaterial } from "../../PatternMaterial/PatternMaterial";

type ShrubProps = {
  readonly position: readonly [number, number, number];
  readonly size: number;
  readonly color: string;
};

/** A shrub clipped into a low round clump, for a terrace to grow. */
export const Shrub = ({ position, size, color }: ShrubProps) => {
  return (
    <mesh
      castShadow
      name="shrub"
      position={position}
      receiveShadow
      scale={[size, size * 0.85, size]}
    >
      <icosahedronGeometry args={[1, 2]} />
      <PatternMaterial color={color} pattern="leaves" />
    </mesh>
  );
};
