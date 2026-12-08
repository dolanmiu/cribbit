import { deskReach, deskSize, deskSpot } from "../../critters/places/critterPlaces";

const legs = [
  [-0.38, -0.17],
  [0.38, -0.17],
  [-0.38, 0.17],
  [0.38, 0.17],
] as const;

/**
 * The desk of the critter in `slot`, where it goes to work. It stands just in
 * front of the critter's spot, with its laptop turned towards the critter and
 * a mug beside it.
 */
export function Desk({ slot }: { readonly slot: number }) {
  const spot = deskSpot(slot);

  return (
    <group name={`desk ${slot}`} position={[spot.x, -0.03, spot.z + deskReach]}>
      <mesh castShadow position={[0, 0.48, 0]} receiveShadow>
        <boxGeometry args={[deskSize.width, 0.06, deskSize.depth]} />
        <meshToonMaterial color="#d4a47c" />
      </mesh>
      {legs.map(([x, z]) => (
        <mesh castShadow key={`${x},${z}`} position={[x, 0.23, z]}>
          <cylinderGeometry args={[0.035, 0.035, 0.46, 6]} />
          <meshToonMaterial color="#a97c5a" />
        </mesh>
      ))}
      <mesh position={[-0.06, 0.525, -0.04]}>
        <boxGeometry args={[0.36, 0.025, 0.24]} />
        <meshToonMaterial color="#6e7f74" />
      </mesh>
      <mesh position={[-0.06, 0.63, 0.09]} rotation-x={0.28}>
        <boxGeometry args={[0.36, 0.22, 0.02]} />
        <meshToonMaterial color="#53675b" />
      </mesh>
      <mesh castShadow position={[0.3, 0.56, 0.02]}>
        <cylinderGeometry args={[0.05, 0.045, 0.1, 10]} />
        <meshToonMaterial color="#e98f9a" />
      </mesh>
    </group>
  );
}
