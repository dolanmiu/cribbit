/** A resident bunny, so the meadow has someone in it before any agent arrives. */
export function Bunny() {
  return (
    <group name="bunny" position={[4.2, -0.03, 0.4]} scale={1.18}>
      <mesh castShadow position={[0, 0.3, 0]}>
        <sphereGeometry args={[0.42, 12, 8]} />
        <meshToonMaterial color="#f0e8d6" />
      </mesh>
      <mesh castShadow position={[0, 0.65, 0.08]}>
        <sphereGeometry args={[0.29, 12, 8]} />
        <meshToonMaterial color="#f7efe0" />
      </mesh>
      <mesh castShadow position={[-0.14, 1.02, 0.03]} rotation-z={-0.12}>
        <capsuleGeometry args={[0.1, 0.42, 4, 8]} />
        <meshToonMaterial color="#f7efe0" />
      </mesh>
      <mesh castShadow position={[0.14, 1.02, 0.03]} rotation-z={0.12}>
        <capsuleGeometry args={[0.1, 0.42, 4, 8]} />
        <meshToonMaterial color="#f7efe0" />
      </mesh>
      <mesh position={[-0.1, 0.69, 0.34]}>
        <sphereGeometry args={[0.035, 8, 6]} />
        <meshBasicMaterial color="#53675b" />
      </mesh>
      <mesh position={[0.1, 0.69, 0.34]}>
        <sphereGeometry args={[0.035, 8, 6]} />
        <meshBasicMaterial color="#53675b" />
      </mesh>
      <mesh position={[0, 0.58, 0.36]}>
        <sphereGeometry args={[0.045, 8, 6]} />
        <meshBasicMaterial color="#dd9c9b" />
      </mesh>
    </group>
  );
}
