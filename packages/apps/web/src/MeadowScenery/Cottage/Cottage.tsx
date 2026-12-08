import { cottageFootprint } from "../sceneryLayout";

const { x, z, width, depth } = cottageFootprint;

/** The household's first home, already standing when the meadow opens. */
export const Cottage = () => {
  return (
    <group name="cottage" position={[x, -0.05, z]}>
      <mesh castShadow position={[0, 0.62, 0]}>
        <boxGeometry args={[width, 1.2, depth]} />
        <meshToonMaterial color="#f0c4aa" />
      </mesh>
      <mesh castShadow position={[-0.36, 1.34, 0]} rotation-z={0.55}>
        <boxGeometry args={[0.98, 0.16, 1.72]} />
        <meshToonMaterial color="#c87f76" />
      </mesh>
      <mesh castShadow position={[0.36, 1.34, 0]} rotation-z={-0.55}>
        <boxGeometry args={[0.98, 0.16, 1.72]} />
        <meshToonMaterial color="#c87f76" />
      </mesh>
      <mesh position={[-0.48, 0.72, 0.74]}>
        <boxGeometry args={[0.32, 0.38, 0.08]} />
        <meshToonMaterial color="#8dbcc0" />
      </mesh>
      <mesh position={[0.48, 0.72, 0.74]}>
        <boxGeometry args={[0.32, 0.38, 0.08]} />
        <meshToonMaterial color="#8dbcc0" />
      </mesh>
      <mesh position={[0, 0.38, 0.76]}>
        <boxGeometry args={[0.34, 0.62, 0.08]} />
        <meshToonMaterial color="#9d7663" />
      </mesh>
    </group>
  );
};
