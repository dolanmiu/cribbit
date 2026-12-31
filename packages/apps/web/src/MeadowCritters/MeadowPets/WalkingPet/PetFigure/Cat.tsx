import type { RefObject } from "react";
import type { Group } from "three";

import type { PetCoat } from "@punktown/models";

import { coatLooks } from "../../../../pets/petLooks";

type CatProps = {
  readonly coat: PetCoat;
  /** The tail, which the cat swishes as it goes. */
  readonly tail: RefObject<Group | null>;
};

/**
 * A cat on all fours, facing +z: a long low body, a round head with pointed
 * ears, a pink nose and a tail held up behind. Its coat's markings lie over
 * its back as a saddle, and a calico has a dark patch over one eye too.
 */
export const Cat = ({ coat, tail }: CatProps) => {
  const look = coatLooks[coat];

  return (
    <group name="cat">
      <mesh castShadow position={[0, 0.2, 0]} scale={[1, 0.85, 1.6]}>
        <sphereGeometry args={[0.16, 12, 8]} />
        <meshToonMaterial color={look.fur} />
      </mesh>
      <mesh position={[0, 0.27, -0.03]} scale={[1.05, 0.55, 1.3]}>
        <sphereGeometry args={[0.13, 10, 8]} />
        <meshToonMaterial color={look.markings} />
      </mesh>
      <mesh position={[0, 0.16, 0.06]} scale={[0.8, 0.6, 1.3]}>
        <sphereGeometry args={[0.12, 10, 8]} />
        <meshToonMaterial color={look.belly} />
      </mesh>
      {[-1, 1].flatMap((side) =>
        [-1, 1].map((end) => (
          <mesh castShadow key={`${side} ${end}`} position={[side * 0.08, 0.07, end * 0.14]}>
            <cylinderGeometry args={[0.035, 0.035, 0.14, 6]} />
            <meshToonMaterial color={look.fur} />
          </mesh>
        )),
      )}
      <mesh castShadow position={[0, 0.36, 0.22]}>
        <sphereGeometry args={[0.13, 12, 8]} />
        <meshToonMaterial color={look.fur} />
      </mesh>
      {coat === "calico" && (
        <mesh position={[0.05, 0.4, 0.3]} scale={[1, 1, 0.6]}>
          <sphereGeometry args={[0.055, 8, 6]} />
          <meshToonMaterial color={look.accent} />
        </mesh>
      )}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 0.075, 0.48, 0.2]} rotation-z={side * -0.25}>
          <coneGeometry args={[0.05, 0.11, 4]} />
          <meshToonMaterial color={look.fur} />
        </mesh>
      ))}
      <mesh position={[0, 0.33, 0.32]} scale={[1.3, 0.8, 0.8]}>
        <sphereGeometry args={[0.045, 8, 6]} />
        <meshToonMaterial color={look.belly} />
      </mesh>
      <mesh position={[0, 0.35, 0.355]}>
        <sphereGeometry args={[0.016, 6, 4]} />
        <meshBasicMaterial color="#d98b94" />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 0.05, 0.39, 0.33]}>
          <sphereGeometry args={[0.018, 6, 4]} />
          <meshBasicMaterial color="#2f2a28" />
        </mesh>
      ))}
      <group position={[0, 0.25, -0.24]} ref={tail}>
        <mesh castShadow position={[0, 0.13, -0.06]} rotation-x={-0.45}>
          <cylinderGeometry args={[0.026, 0.032, 0.3, 6]} />
          <meshToonMaterial color={look.markings} />
        </mesh>
      </group>
    </group>
  );
};
