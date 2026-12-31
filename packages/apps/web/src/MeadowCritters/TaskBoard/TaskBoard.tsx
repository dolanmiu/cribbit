import { householdScale, type YardFitting } from "@punktown/crib/ground";

/** How many cards fit on the board: three rows of three. */
const shownCards = 9;

const cardSpots = Array.from({ length: shownCards }, (_, index) => ({
  across: ((index % 3) - 1) * 0.26,
  up: 0.98 - Math.floor(index / 3) * 0.17,
  tilt: ((index * 5) % 3) * 0.06 - 0.06,
}));

type TaskBoardProps = {
  readonly place: YardFitting;
  readonly cards: number;
};

/**
 * The household's noticeboard, with a card
 * pinned up for each task waiting its turn, up to as many as fit. A critter
 * starting a task comes and takes its card down, so the board empties as the
 * household gets through its work.
 */
export const TaskBoard = ({ place, cards }: TaskBoardProps) => {
  return (
    <group
      name="task board"
      position={[place.at.x, -0.03, place.at.z]}
      rotation-y={place.facing}
      scale={householdScale}
    >
      {[-0.4, 0.4].map((across) => (
        <mesh castShadow key={across} position={[across, 0.45, 0]}>
          <boxGeometry args={[0.06, 0.9, 0.06]} />
          <meshToonMaterial color="#a97c5a" />
        </mesh>
      ))}
      <mesh castShadow position={[0, 0.88, 0]} receiveShadow>
        <boxGeometry args={[0.86, 0.56, 0.05]} />
        <meshToonMaterial color="#c99a6e" />
      </mesh>
      {cardSpots.slice(0, Math.min(cards, shownCards)).map(({ across, up, tilt }) => (
        <group key={`${across},${up}`} name="card" position={[across, up, 0.03]} rotation-z={tilt}>
          <mesh>
            <boxGeometry args={[0.2, 0.13, 0.008]} />
            <meshToonMaterial color="#fff9e8" />
          </mesh>
          <mesh position={[0, 0.045, 0.008]}>
            <sphereGeometry args={[0.018, 8, 6]} />
            <meshToonMaterial color="#b4756b" />
          </mesh>
        </group>
      ))}
    </group>
  );
};
