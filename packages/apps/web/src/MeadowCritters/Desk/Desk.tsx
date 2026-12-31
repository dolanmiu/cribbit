import { type DeskPlace, deskReach, deskSize, householdScale } from "@punktown/crib/ground";
import type { Workstation } from "@punktown/models";

import { PaperStack } from "../PaperStack/PaperStack";
import { Laptop } from "./Laptop/Laptop";
import { WritingThings } from "./WritingThings/WritingThings";

const legs = [
  [-0.38, -0.17],
  [0.38, -0.17],
  [-0.38, 0.17],
  [0.38, 0.17],
] as const;

type DeskProps = {
  readonly slot: number;
  readonly place: DeskPlace;
  /** How many of its critter's tasks are waiting their turn, stacked as paper beside the laptop. */
  readonly waiting: number;
  /** What its critter works at, which says what its agent can reach. */
  readonly workstation: Workstation;
};

/**
 * The desk of the critter in `slot`, where it goes to work. It stands just in
 * front of the critter's spot, with a mug on it and a sheet of paper for each
 * task still waiting, so a critter with a lot on reads as one at a glance. A
 * computer has a laptop turned towards the critter; a writing desk has a
 * notebook and a lamp instead, so who can reach files and who can't shows
 * from across the meadow.
 */
export const Desk = ({ slot, place, waiting, workstation }: DeskProps) => {
  const { spot, standing } = place;

  // With no land to stand it on, its critter works treading water.
  if (!standing) {
    return null;
  }

  return (
    <group
      name={`desk ${slot}`}
      position={[spot.x, -0.03, spot.z + deskReach]}
      scale={householdScale}
    >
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
      {workstation === "computer" ? <Laptop /> : <WritingThings />}
      <PaperStack position={[0.3, 0.51, -0.1]} sheets={waiting} />
      <mesh castShadow position={[0.32, 0.56, 0.13]}>
        <cylinderGeometry args={[0.05, 0.045, 0.1, 10]} />
        <meshToonMaterial color="#e98f9a" />
      </mesh>
    </group>
  );
};
