import type { CritterSpecies } from "@cribbit/models";

import type { Pose } from "../../../critters/walking/poses";
import { type FigureParts, figureParts } from "../CritterFigure/figureParts";

/** The colours of a critter's towel and toothbrush, from the bathroom's own. */
const colours = {
  towel: "#e98f9a",
  stripe: "#fff9e8",
  handle: "#b98ad6",
  bristles: "#ffffff",
  foam: "#ffffff",
} as const;

/** A pink towel over its head, rubbing it dry, its ends hanging down either side. */
const Towel = ({ parts: { top, width } }: { readonly parts: FigureParts }) => (
  <group name="towel on head" position={[0, top - 0.03, 0]}>
    <mesh castShadow scale={[width * 1.08, 0.18, width * 1.02]}>
      <sphereGeometry args={[0.5, 12, 8]} />
      <meshToonMaterial color={colours.towel} />
    </mesh>
    {[-1, 1].map((side) => (
      <group key={side} position={[side * width * 0.52, -0.17, 0]} rotation-z={side * 0.15}>
        <mesh castShadow>
          <boxGeometry args={[0.06, 0.32, width * 0.75]} />
          <meshToonMaterial color={colours.towel} />
        </mesh>
        <mesh position={[0, -0.11, 0]}>
          <boxGeometry args={[0.065, 0.03, width * 0.76]} />
          <meshToonMaterial color={colours.stripe} />
        </mesh>
      </group>
    ))}
  </group>
);

/** A toothbrush at its mouth, held across it, with froth where it scrubs. */
const Toothbrush = ({ parts }: { readonly parts: FigureParts }) => (
  <group name="toothbrush" position={[0.06, parts.mouth, parts.front]} rotation-y={0.35}>
    <mesh position={[0.13, 0, 0]} rotation-z={Math.PI / 2}>
      <cylinderGeometry args={[0.024, 0.024, 0.26, 6]} />
      <meshToonMaterial color={colours.handle} />
    </mesh>
    <mesh position={[0, 0.026, 0]}>
      <boxGeometry args={[0.055, 0.04, 0.036]} />
      <meshToonMaterial color={colours.bristles} />
    </mesh>
    <mesh position={[-0.03, 0.01, 0.025]}>
      <sphereGeometry args={[0.05, 8, 6]} />
      <meshToonMaterial color={colours.foam} />
    </mesh>
  </group>
);

/** What a critter washing carries for each pose: a towel to dry off with, or a toothbrush. */
const kit: Partial<Record<Pose, typeof Towel>> = {
  dry: Towel,
  brush: Toothbrush,
};

/**
 * What a critter has with it at the end of a wash: a towel over its head as
 * it dries off, or a toothbrush at its mouth as it brushes its teeth.
 * Nothing for any other pose.
 */
export const BathKit = ({
  pose,
  species,
}: {
  readonly pose: Pose;
  readonly species: CritterSpecies;
}) => {
  const Kit = kit[pose];

  return Kit === undefined ? null : <Kit parts={figureParts[species]} />;
};
