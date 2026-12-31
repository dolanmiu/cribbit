import type { RefObject } from "react";
import type { Group } from "three";

import type { PetCoat } from "@punktown/models";

import { coatLooks } from "../../../../pets/petLooks";

type DogProps = {
  readonly coat: PetCoat;
  /** The tail, which the dog wags. */
  readonly tail: RefObject<Group | null>;
};

/** Where a spotty dog's spots sit on its body. */
const spots = [
  [0.12, 0.3, -0.05],
  [-0.13, 0.27, 0.08],
  [0.04, 0.4, -0.16],
] as const;

/**
 * A dog on all fours, facing +z: a sturdy body, a round head with a pale
 * snout and a dark nose, floppy ears in its coat's markings and a tail up
 * behind. A spotty dog has dark spots over its back.
 */
export const Dog = ({ coat, tail }: DogProps) => {
  const look = coatLooks[coat];

  return (
    <group name="dog">
      <mesh castShadow position={[0, 0.26, 0]} scale={[1, 0.9, 1.55]}>
        <sphereGeometry args={[0.19, 12, 8]} />
        <meshToonMaterial color={look.fur} />
      </mesh>
      <mesh position={[0, 0.2, 0.06]} scale={[0.85, 0.6, 1.3]}>
        <sphereGeometry args={[0.14, 10, 8]} />
        <meshToonMaterial color={look.belly} />
      </mesh>
      {coat === "spotty" &&
        spots.map((at) => (
          <mesh key={at.join(" ")} position={at} scale={[1, 0.4, 1]}>
            <sphereGeometry args={[0.06, 8, 6]} />
            <meshToonMaterial color={look.markings} />
          </mesh>
        ))}
      {[-1, 1].flatMap((side) =>
        [-1, 1].map((end) => (
          <mesh castShadow key={`${side} ${end}`} position={[side * 0.1, 0.09, end * 0.17]}>
            <cylinderGeometry args={[0.045, 0.045, 0.18, 6]} />
            <meshToonMaterial color={look.fur} />
          </mesh>
        )),
      )}
      <mesh castShadow position={[0, 0.45, 0.27]}>
        <sphereGeometry args={[0.15, 12, 8]} />
        <meshToonMaterial color={look.fur} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh
          castShadow
          key={side}
          position={[side * 0.14, 0.43, 0.25]}
          rotation-z={side * 0.3}
          scale={[0.6, 1.4, 1]}
        >
          <sphereGeometry args={[0.065, 8, 6]} />
          <meshToonMaterial color={look.markings} />
        </mesh>
      ))}
      <mesh position={[0, 0.41, 0.4]} scale={[1, 0.8, 1.3]}>
        <sphereGeometry args={[0.075, 10, 8]} />
        <meshToonMaterial color={look.belly} />
      </mesh>
      <mesh position={[0, 0.44, 0.49]}>
        <sphereGeometry args={[0.028, 8, 6]} />
        <meshBasicMaterial color="#2f2a28" />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 0.06, 0.5, 0.39]}>
          <sphereGeometry args={[0.02, 6, 4]} />
          <meshBasicMaterial color="#2f2a28" />
        </mesh>
      ))}
      <group position={[0, 0.34, -0.28]} ref={tail}>
        <mesh castShadow position={[0, 0.08, -0.06]} rotation-x={-0.8}>
          <cylinderGeometry args={[0.025, 0.035, 0.2, 6]} />
          <meshToonMaterial color={look.fur} />
        </mesh>
      </group>
    </group>
  );
};
