import { chatBench, needSpots } from "../../critters/places/needSpots";
import { Butterflies } from "./Butterflies/Butterflies";

const wood = "#d4a47c";
const darkWood = "#a97c5a";

/** The picnic table by the cottage, with a bowl of berries, where a hungry critter snacks. */
const PicnicTable = () => {
  const table = needSpots.hunger.blocks;

  if (table === null) {
    return null;
  }

  return (
    <group name="picnic table" position={[table.at.x, -0.03, table.at.z]}>
      <mesh castShadow position={[0, 0.42, 0]} receiveShadow>
        <boxGeometry args={[table.width, 0.05, table.depth]} />
        <meshToonMaterial color={wood} />
      </mesh>
      {[-0.25, 0.25].map((x) => (
        <mesh castShadow key={x} position={[x, 0.2, 0]}>
          <boxGeometry args={[0.06, 0.4, table.depth - 0.08]} />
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
const Bench = () => {
  return (
    <group name="bench" position={[chatBench.at.x, -0.03, chatBench.at.z]}>
      <mesh castShadow position={[0, 0.26, 0]} receiveShadow>
        <boxGeometry args={[0.3, 0.05, chatBench.length]} />
        <meshToonMaterial color={wood} />
      </mesh>
      <mesh castShadow position={[-0.13, 0.46, 0]}>
        <boxGeometry args={[0.04, 0.3, chatBench.length]} />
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
const NapMats = () => {
  return (
    <group name="nap mats">
      {needSpots.energy.seats.map(({ at, facing }) => (
        <group key={`${at.x},${at.z}`} position={[at.x, -0.02, at.z]} rotation-y={facing}>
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
const Cushions = () => {
  return (
    <group name="cushions">
      {needSpots.comfort.seats.map(({ at }, index) => (
        <mesh key={`${at.x},${at.z}`} position={[at.x, 0, at.z]} receiveShadow scale={[1, 0.35, 1]}>
          <sphereGeometry args={[0.36, 12, 8]} />
          <meshToonMaterial color={index % 2 === 0 ? "#f1c96e" : "#e98f9a"} />
        </mesh>
      ))}
    </group>
  );
};

/**
 * Where critters go on a break, one place for each need (see `needSpots`):
 * the picnic table, the nap mats, the butterflies over the flower bed, the
 * bench, and the cushions. The pond is already there for a splash.
 */
export const BreakSpots = ({ still }: { readonly still: boolean }) => {
  return (
    <group name="break spots">
      <PicnicTable />
      <Bench />
      <NapMats />
      <Cushions />
      <Butterflies still={still} />
    </group>
  );
};
