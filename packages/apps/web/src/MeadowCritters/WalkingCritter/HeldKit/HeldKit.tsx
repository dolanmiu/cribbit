import type { Pose } from "@punktown/crib/ground";
import type { CritterSpecies } from "@punktown/models";

import { aimingLean } from "../../../critters/walking/poses";
import { tableTop } from "../../../FurnitureModel/PlayPieces/PoolTable";
import { type FigureParts, figureParts } from "../CritterFigure/figureParts";

/** The colours of a critter's towel, toothbrush and pool cue, from the furniture's own. */
const colours = {
  towel: "#e98f9a",
  stripe: "#fff9e8",
  handle: "#b98ad6",
  bristles: "#ffffff",
  foam: "#ffffff",
  cue: "#d4a47c",
  butt: "#a97c5a",
  chalk: "#8dbcc0",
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

/** How far behind a critter its cue's butt is, how far ahead its tip, and how far the butt is held above the tip. */
const cueReach = { back: 0.25, ahead: 0.8, rise: 0.06 } as const;

/**
 * Where a critter's cue runs in its own frame, from the butt at its side to
 * the tip ahead of it: held so that leaning in to aim, which lowers what's
 * ahead of it, brings the tip down just over the baize, whatever its size.
 */
const cueSpan = ({ width }: FigureParts) => {
  const over = tableTop + 0.04;
  const tip = (over + cueReach.ahead * Math.sin(aimingLean)) / Math.cos(aimingLean);
  const along = { y: -cueReach.rise, z: cueReach.ahead + cueReach.back };

  return {
    butt: [width * 0.42, tip + cueReach.rise, -cueReach.back] as const,
    length: Math.hypot(along.y, along.z),
    turn: Math.atan2(along.z, along.y),
  };
};

/** A pool cue held along its side, its butt wrapped dark and its tip chalked blue. */
const Cue = ({ parts }: { readonly parts: FigureParts }) => {
  const { butt, length, turn } = cueSpan(parts);

  return (
    <group name="pool cue" position={butt} rotation-x={turn}>
      <mesh position={[0, length / 2, 0]}>
        <cylinderGeometry args={[0.016, 0.03, length, 6]} />
        <meshToonMaterial color={colours.cue} />
      </mesh>
      <mesh position={[0, length * 0.12, 0]}>
        <cylinderGeometry args={[0.031, 0.032, length * 0.24, 6]} />
        <meshToonMaterial color={colours.butt} />
      </mesh>
      <mesh position={[0, length + 0.01, 0]}>
        <cylinderGeometry args={[0.017, 0.017, 0.025, 6]} />
        <meshToonMaterial color={colours.chalk} />
      </mesh>
    </group>
  );
};

/** What a critter carries for each pose: a towel to dry off with, a toothbrush, or a pool cue. */
const kit: Partial<Record<Pose, typeof Towel>> = {
  dry: Towel,
  brush: Toothbrush,
  cue: Cue,
};

/**
 * What a critter has in hand for what it's doing: a towel over its head as
 * it dries off, a toothbrush at its mouth as it brushes its teeth, or a cue
 * as it plays pool. Nothing for any other pose.
 */
export const HeldKit = ({
  pose,
  species,
}: {
  readonly pose: Pose;
  readonly species: CritterSpecies;
}) => {
  const Kit = kit[pose];

  return Kit === undefined ? null : <Kit parts={figureParts[species]} />;
};
