type GullProps = {
  readonly position: readonly [number, number, number];
  readonly facing: number;
};

/** A plump white gull at rest, the sort that takes a town over as soon as it has a quay. */
export const Gull = ({ position, facing }: GullProps) => {
  return (
    <group name="gull" position={position} rotation-y={facing}>
      <mesh castShadow position={[0, 0.13, 0]} scale={[0.11, 0.11, 0.17]}>
        <sphereGeometry args={[1, 10, 8]} />
        <meshToonMaterial color="#f4f7f6" />
      </mesh>
      <mesh position={[0, 0.17, -0.09]} rotation-x={0.25} scale={[0.1, 0.05, 0.17]}>
        <sphereGeometry args={[1, 8, 6]} />
        <meshToonMaterial color="#a9bcc4" />
      </mesh>
      <mesh castShadow position={[0, 0.27, 0.11]}>
        <sphereGeometry args={[0.075, 10, 8]} />
        <meshToonMaterial color="#f4f7f6" />
      </mesh>
      <mesh position={[0, 0.26, 0.2]} rotation-x={Math.PI / 2}>
        <coneGeometry args={[0.025, 0.08, 5]} />
        <meshToonMaterial color="#f2a33c" />
      </mesh>
    </group>
  );
};
