/** The laptop on a computer desk, open towards its critter. */
export const Laptop = () => {
  return (
    <group name="laptop">
      <mesh position={[-0.06, 0.525, -0.04]}>
        <boxGeometry args={[0.36, 0.025, 0.24]} />
        <meshToonMaterial color="#6e7f74" />
      </mesh>
      <mesh position={[-0.06, 0.63, 0.09]} rotation-x={0.28}>
        <boxGeometry args={[0.36, 0.22, 0.02]} />
        <meshToonMaterial color="#53675b" />
      </mesh>
    </group>
  );
};
