/** A frog critter, small and wide-eyed, in the greens of its portrait in the tray. */
export const Frog = () => {
  return (
    <group name="frog">
      <mesh castShadow position={[0, 0.27, 0]} scale={[0.8, 0.76, 0.76]}>
        <sphereGeometry args={[0.42, 12, 8]} />
        <meshToonMaterial color="#86b57f" />
      </mesh>
      <mesh castShadow position={[0, 0.56, 0.05]} scale={[1.05, 0.85, 0.94]}>
        <sphereGeometry args={[0.3, 12, 8]} />
        <meshToonMaterial color="#9fca92" />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 0.155, 0.78, 0.07]}>
          <mesh castShadow>
            <sphereGeometry args={[0.12, 10, 8]} />
            <meshToonMaterial color="#9fca92" />
          </mesh>
          <mesh position={[0, 0.01, 0.07]}>
            <sphereGeometry args={[0.075, 8, 6]} />
            <meshBasicMaterial color="#fffdf2" />
          </mesh>
          <mesh position={[0, 0.01, 0.135]}>
            <sphereGeometry args={[0.035, 8, 6]} />
            <meshBasicMaterial color="#3f5546" />
          </mesh>
        </group>
      ))}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 0.19, 0.52, 0.25]}>
          <sphereGeometry args={[0.05, 8, 6]} />
          <meshBasicMaterial color="#e98f9a" />
        </mesh>
      ))}
    </group>
  );
};
