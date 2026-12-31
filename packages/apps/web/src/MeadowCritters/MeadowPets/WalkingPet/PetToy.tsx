import type { ReactNode } from "react";

import type { PetToyKind } from "@punktown/models";

/** Each toy as it lies on the grass, small enough to bat about. */
const toys: Readonly<Record<PetToyKind, ReactNode>> = {
  "yarn-ball": (
    <mesh castShadow position={[0, 0.06, 0]}>
      <sphereGeometry args={[0.06, 10, 8]} />
      <meshToonMaterial color="#d86b7a" />
    </mesh>
  ),
  "feather-wand": (
    <group rotation-z={0.6}>
      <mesh position={[0, 0.15, 0]}>
        <cylinderGeometry args={[0.008, 0.008, 0.3, 4]} />
        <meshToonMaterial color="#a77b4f" />
      </mesh>
      <mesh position={[0, 0.31, 0]} scale={[0.5, 1.4, 0.3]}>
        <sphereGeometry args={[0.04, 8, 6]} />
        <meshToonMaterial color="#7dbcc5" />
      </mesh>
    </group>
  ),
  "toy-mouse": (
    <mesh castShadow position={[0, 0.035, 0]} scale={[0.8, 0.7, 1.3]}>
      <sphereGeometry args={[0.05, 8, 6]} />
      <meshToonMaterial color="#a9a5a0" />
    </mesh>
  ),
  "tennis-ball": (
    <mesh castShadow position={[0, 0.055, 0]}>
      <sphereGeometry args={[0.055, 10, 8]} />
      <meshToonMaterial color="#d3df4a" />
    </mesh>
  ),
  "rope-toy": (
    <mesh castShadow position={[0, 0.03, 0]} rotation-z={Math.PI / 2}>
      <cylinderGeometry args={[0.028, 0.028, 0.24, 6]} />
      <meshToonMaterial color="#c9a46a" />
    </mesh>
  ),
  "squeaky-bone": (
    <group position={[0, 0.03, 0]}>
      <mesh castShadow rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[0.022, 0.022, 0.16, 6]} />
        <meshToonMaterial color="#f4efe4" />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 0.085, 0, 0]}>
          <sphereGeometry args={[0.035, 8, 6]} />
          <meshToonMaterial color="#f4efe4" />
        </mesh>
      ))}
    </group>
  ),
};

/** A toy a pet plays with, set down in front of it. */
export const PetToy = ({ toy }: { readonly toy: PetToyKind }) => {
  return <group name={`toy ${toy}`}>{toys[toy]}</group>;
};
