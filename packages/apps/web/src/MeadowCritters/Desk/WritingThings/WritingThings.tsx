/** What's on a writing desk: a notebook open towards its critter, a pencil across it, and a lamp. */
export const WritingThings = () => {
  return (
    <group name="writing things">
      {([-1, 1] as const).map((side) => (
        <mesh key={side} position={[-0.06 + side * 0.075, 0.522, -0.05]} rotation-z={side * 0.06}>
          <boxGeometry args={[0.15, 0.018, 0.2]} />
          <meshToonMaterial color="#fff9e8" />
        </mesh>
      ))}
      <mesh position={[-0.06, 0.514, -0.05]}>
        <boxGeometry args={[0.33, 0.012, 0.22]} />
        <meshToonMaterial color="#b4756b" />
      </mesh>
      <mesh position={[0.02, 0.542, -0.06]} rotation={[Math.PI / 2, 0, 0.7]}>
        <cylinderGeometry args={[0.009, 0.009, 0.17, 6]} />
        <meshToonMaterial color="#e6b450" />
      </mesh>
      <mesh castShadow position={[-0.36, 0.525, 0.1]}>
        <cylinderGeometry args={[0.055, 0.065, 0.03, 12]} />
        <meshToonMaterial color="#53675b" />
      </mesh>
      <mesh castShadow position={[-0.36, 0.63, 0.1]}>
        <cylinderGeometry args={[0.012, 0.012, 0.2, 6]} />
        <meshToonMaterial color="#53675b" />
      </mesh>
      <mesh castShadow position={[-0.36, 0.755, 0.1]}>
        <cylinderGeometry args={[0.045, 0.095, 0.11, 12]} />
        <meshToonMaterial color="#f3d98b" />
      </mesh>
    </group>
  );
};
