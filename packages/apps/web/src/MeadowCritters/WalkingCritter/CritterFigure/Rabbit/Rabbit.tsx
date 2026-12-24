/** A rabbit critter, in the cream and pink of its portrait in the tray. */
export const Rabbit = () => {
  return (
    <group name="rabbit">
      <mesh castShadow position={[0, 0.31, 0]} scale={[0.74, 1, 0.72]}>
        <sphereGeometry args={[0.42, 12, 8]} />
        <meshToonMaterial color="#ebdfc8" />
      </mesh>
      <mesh castShadow position={[0, 0.65, 0.06]}>
        <sphereGeometry args={[0.27, 12, 8]} />
        <meshToonMaterial color="#f7efe0" />
      </mesh>
      <mesh castShadow position={[-0.13, 1.02, 0.03]} rotation-z={-0.12}>
        <capsuleGeometry args={[0.1, 0.42, 4, 8]} />
        <meshToonMaterial color="#f7efe0" />
      </mesh>
      <mesh castShadow position={[0.13, 1.02, 0.03]} rotation-z={0.12}>
        <capsuleGeometry args={[0.1, 0.42, 4, 8]} />
        <meshToonMaterial color="#f7efe0" />
      </mesh>
      <mesh position={[-0.095, 0.69, 0.305]}>
        <sphereGeometry args={[0.035, 8, 6]} />
        <meshBasicMaterial color="#53675b" />
      </mesh>
      <mesh position={[0.095, 0.69, 0.305]}>
        <sphereGeometry args={[0.035, 8, 6]} />
        <meshBasicMaterial color="#53675b" />
      </mesh>
      <mesh position={[0, 0.58, 0.32]}>
        <sphereGeometry args={[0.045, 8, 6]} />
        <meshBasicMaterial color="#dd9c9b" />
      </mesh>
    </group>
  );
};
