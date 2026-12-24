/** A bear critter, round-eared and tall in the back, in the browns of its portrait in the tray. */
export const Bear = () => {
  return (
    <group name="bear">
      <mesh castShadow position={[0, 0.36, 0]} scale={[0.72, 0.98, 0.7]}>
        <sphereGeometry args={[0.45, 12, 8]} />
        <meshToonMaterial color="#b98c68" />
      </mesh>
      <mesh castShadow position={[0, 0.78, 0.05]}>
        <sphereGeometry args={[0.29, 12, 8]} />
        <meshToonMaterial color="#c79a75" />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 0.2, 1.02, 0]}>
          <mesh castShadow>
            <sphereGeometry args={[0.11, 10, 8]} />
            <meshToonMaterial color="#c79a75" />
          </mesh>
          <mesh position={[0, 0, 0.06]} scale={[1, 1, 0.5]}>
            <sphereGeometry args={[0.06, 8, 6]} />
            <meshBasicMaterial color="#e6c4a2" />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.71, 0.27]} scale={[1.15, 0.85, 0.8]}>
        <sphereGeometry args={[0.12, 10, 8]} />
        <meshToonMaterial color="#efd9bd" />
      </mesh>
      <mesh position={[0, 0.75, 0.37]}>
        <sphereGeometry args={[0.04, 8, 6]} />
        <meshBasicMaterial color="#5b4a3f" />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 0.1, 0.85, 0.3]}>
          <sphereGeometry args={[0.035, 8, 6]} />
          <meshBasicMaterial color="#4a3d33" />
        </mesh>
      ))}
    </group>
  );
};
