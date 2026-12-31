import {
  benchLength,
  householdScale,
  type NeedSpot,
  picnicTableSize,
  type Yard,
} from "@punktown/crib/ground";

import { Butterflies } from "./Butterflies/Butterflies";

const wood = "#d4a47c";
const darkWood = "#a97c5a";

type SpotProps = { readonly spot: NeedSpot };

/** The picnic table, where a hungry critter snacks on berries. */
const PicnicTable = ({ spot }: SpotProps) => {
  return (
    <group name="picnic table" position={[spot.at.x, -0.03, spot.at.z]} scale={householdScale}>
      <mesh castShadow position={[0, 0.42, 0]} receiveShadow>
        <boxGeometry args={[picnicTableSize.width, 0.05, picnicTableSize.depth]} />
        <meshToonMaterial color={wood} />
      </mesh>
      {[-0.25, 0.25].map((x) => (
        <mesh castShadow key={x} position={[x, 0.2, 0]}>
          <boxGeometry args={[0.06, 0.4, picnicTableSize.depth - 0.08]} />
          <meshToonMaterial color={darkWood} />
        </mesh>
      ))}
      <mesh position={[0.1, 0.48, 0]}>
        <cylinderGeometry args={[0.12, 0.08, 0.07, 10]} />
        <meshToonMaterial color="#fff9e8" />
      </mesh>
      {[-0.04, 0.03, 0.08].map((offset) => (
        <mesh key={offset} position={[0.1 + offset, 0.54, offset * 0.8]}>
          <sphereGeometry args={[0.035, 8, 6]} />
          <meshToonMaterial color="#b4756b" />
        </mesh>
      ))}
    </group>
  );
};

/** The bench critters gather in front of for a chat. */
const Bench = ({ spot }: SpotProps) => {
  return (
    <group name="bench" position={[spot.at.x, -0.03, spot.at.z]} scale={householdScale}>
      <mesh castShadow position={[0, 0.26, 0]} receiveShadow>
        <boxGeometry args={[0.3, 0.05, benchLength]} />
        <meshToonMaterial color={wood} />
      </mesh>
      <mesh castShadow position={[-0.13, 0.46, 0]}>
        <boxGeometry args={[0.04, 0.3, benchLength]} />
        <meshToonMaterial color={wood} />
      </mesh>
      {[-0.45, 0.45].map((z) => (
        <mesh castShadow key={z} position={[0, 0.12, z]}>
          <boxGeometry args={[0.26, 0.24, 0.05]} />
          <meshToonMaterial color={darkWood} />
        </mesh>
      ))}
    </group>
  );
};

/** A mat with a pillow at each nap seat, for a tired critter to curl up on. */
const NapMats = ({ spot }: SpotProps) => {
  return (
    <group name="nap mats">
      {spot.seats.map(({ at, facing }) => (
        <group
          key={`${at.x},${at.z}`}
          position={[at.x, -0.02, at.z]}
          rotation-y={facing}
          scale={householdScale}
        >
          <mesh receiveShadow>
            <boxGeometry args={[0.62, 0.04, 0.78]} />
            <meshToonMaterial color="#c992bd" />
          </mesh>
          <mesh position={[0, 0.05, -0.28]}>
            <boxGeometry args={[0.4, 0.07, 0.18]} />
            <meshToonMaterial color="#fff9e8" />
          </mesh>
        </group>
      ))}
    </group>
  );
};

/** A plump cushion at each cosy seat. */
const Cushions = ({ spot }: SpotProps) => {
  return (
    <group name="cushions">
      {spot.seats.map(({ at }, index) => (
        <group key={`${at.x},${at.z}`} position={[at.x, 0, at.z]} scale={householdScale}>
          <mesh receiveShadow scale={[1, 0.35, 1]}>
            <sphereGeometry args={[0.36, 12, 8]} />
            <meshToonMaterial color={index % 2 === 0 ? "#f1c96e" : "#e98f9a"} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

type BreakSpotsProps = {
  readonly breaks: Yard["breaks"];
  readonly still: boolean;
};

/**
 * Where critters go on a break, one place for each need, wherever there's
 * land for it: the picnic table, the nap mats, the flowers with butterflies
 * over them, the bench, and the cushions. The sea is already there for a wash.
 */
export const BreakSpots = ({ breaks, still }: BreakSpotsProps) => {
  const { hunger, social, energy, comfort, fun } = breaks;

  return (
    <group name="break spots">
      {hunger !== undefined && <PicnicTable spot={hunger} />}
      {social !== undefined && <Bench spot={social} />}
      {energy !== undefined && <NapMats spot={energy} />}
      {comfort !== undefined && <Cushions spot={comfort} />}
      {fun !== undefined && <Butterflies at={fun.at} still={still} />}
    </group>
  );
};
