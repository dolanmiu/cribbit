import { Paint } from "../Paint";
import { furnitureColours as colours } from "../palette";

/**
 * The treasures a crib finds, each a small garden ornament standing on the
 * ground it covers with its front facing +z, painted like the rest of the
 * furniture. Critters walk round them; they're for looking at.
 */

/** A terracotta watering can, standing out on the grass, its spout reaching forward and a rose on the end. */
export const WateringCan = () => {
  return (
    <group name="watering can">
      <mesh castShadow position={[-0.04, 0.09, 0]} receiveShadow>
        <cylinderGeometry args={[0.1, 0.1, 0.18, 14]} />
        <Paint color={colours.terracotta} />
      </mesh>
      <mesh castShadow position={[0.1, 0.15, 0]} rotation-z={-0.95}>
        <cylinderGeometry args={[0.016, 0.022, 0.24, 8]} />
        <Paint color={colours.terracotta} />
      </mesh>
      <mesh position={[0.195, 0.22, 0]} rotation-z={-0.95}>
        <cylinderGeometry args={[0.035, 0.02, 0.03, 10]} />
        <Paint color={colours.leaf} />
      </mesh>
      <mesh castShadow position={[-0.04, 0.18, 0]}>
        <torusGeometry args={[0.075, 0.013, 6, 14, Math.PI]} />
        <Paint color={colours.leaf} />
      </mesh>
    </group>
  );
};

/** A garden gnome in a blue coat and a pink pointed hat, with a white beard. */
export const GardenGnome = () => {
  return (
    <group name="garden gnome">
      <mesh castShadow position={[0, 0.09, 0]} receiveShadow>
        <cylinderGeometry args={[0.065, 0.09, 0.18, 10]} />
        <Paint color={colours.glass} />
      </mesh>
      <mesh position={[0, 0.12, 0]}>
        <cylinderGeometry args={[0.079, 0.081, 0.025, 10]} />
        <Paint color={colours.darkWood} />
      </mesh>
      <mesh castShadow position={[0, 0.235, 0]}>
        <sphereGeometry args={[0.06, 12, 10]} />
        <Paint color={colours.skin} />
      </mesh>
      <mesh position={[0, 0.2, 0.035]} rotation-x={Math.PI - 0.25}>
        <coneGeometry args={[0.055, 0.12, 8]} />
        <Paint color={colours.paper} />
      </mesh>
      <mesh position={[0, 0.235, 0.06]}>
        <sphereGeometry args={[0.018, 8, 6]} />
        <Paint color={colours.pink} />
      </mesh>
      <mesh castShadow position={[0, 0.35, -0.01]} rotation-x={-0.15}>
        <coneGeometry args={[0.066, 0.18, 10]} />
        <Paint color={colours.pink} />
      </mesh>
    </group>
  );
};

/** A stone sundial on a six-sided pedestal, with a brass gnomon and a ring of hours. */
export const Sundial = () => {
  return (
    <group name="sundial">
      <mesh castShadow position={[0, 0.025, 0]} receiveShadow>
        <cylinderGeometry args={[0.17, 0.18, 0.05, 6]} />
        <Paint color={colours.darkStone} />
      </mesh>
      <mesh castShadow position={[0, 0.2, 0]}>
        <cylinderGeometry args={[0.08, 0.1, 0.3, 6]} />
        <Paint color={colours.stone} />
      </mesh>
      <mesh castShadow position={[0, 0.365, 0]} receiveShadow>
        <cylinderGeometry args={[0.21, 0.19, 0.03, 18]} />
        <Paint color={colours.stone} />
      </mesh>
      <mesh position={[0, 0.382, 0]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.15, 0.17, 18]} />
        <Paint color={colours.darkStone} />
      </mesh>
      <mesh castShadow position={[0, 0.43, 0.01]} rotation-x={-0.55}>
        <boxGeometry args={[0.014, 0.09, 0.15]} />
        <Paint color={colours.brass} />
      </mesh>
    </group>
  );
};

/** Where the spyglass's legs stand, by the turn round its stand. */
const legTurns = [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3];

/** How far each leg leans out, from its top under the glass to its foot. */
const legLean = Math.atan(0.15 / 0.4);

/** A brass spyglass on a wooden tripod, looking up and out over the meadow. */
export const Spyglass = () => {
  return (
    <group name="spyglass">
      {legTurns.map((turn) => (
        <group key={turn} rotation-y={turn + Math.PI / 2}>
          <mesh castShadow position={[0.075, 0.2, 0]} rotation-z={legLean}>
            <cylinderGeometry args={[0.012, 0.014, 0.43, 6]} />
            <Paint color={colours.darkWood} />
          </mesh>
        </group>
      ))}
      <group position={[0, 0.42, 0]} rotation-x={Math.PI / 2 - 0.4}>
        <mesh castShadow>
          <cylinderGeometry args={[0.028, 0.036, 0.36, 12]} />
          <Paint color={colours.brass} />
        </mesh>
        <mesh position={[0, 0.18, 0]}>
          <cylinderGeometry args={[0.04, 0.04, 0.03, 12]} />
          <Paint color={colours.darkWood} />
        </mesh>
        <mesh position={[0, 0.196, 0]} rotation-x={-Math.PI / 2}>
          <circleGeometry args={[0.032, 12]} />
          <Paint color={colours.glass} />
        </mesh>
      </group>
    </group>
  );
};

/** A stone bird bath of pond-teal water, with a butter-yellow bird on its rim. */
export const BirdBath = () => {
  return (
    <group name="bird bath">
      <mesh castShadow position={[0, 0.025, 0]} receiveShadow>
        <cylinderGeometry args={[0.13, 0.14, 0.05, 12]} />
        <Paint color={colours.darkStone} />
      </mesh>
      <mesh castShadow position={[0, 0.2, 0]}>
        <cylinderGeometry args={[0.055, 0.08, 0.3, 10]} />
        <Paint color={colours.stone} />
      </mesh>
      <mesh castShadow position={[0, 0.38, 0]} receiveShadow>
        <cylinderGeometry args={[0.23, 0.12, 0.08, 16]} />
        <Paint color={colours.stone} />
      </mesh>
      <mesh position={[0, 0.421, 0]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[0.2, 16]} />
        <Paint color={colours.glass} />
      </mesh>
      <group position={[0.15, 0.45, 0.06]} rotation-y={-0.6}>
        <mesh castShadow scale={[1.25, 0.9, 0.9]}>
          <sphereGeometry args={[0.04, 10, 8]} />
          <Paint color={colours.butter} />
        </mesh>
        <mesh position={[0.04, 0.04, 0]}>
          <sphereGeometry args={[0.027, 10, 8]} />
          <Paint color={colours.butter} />
        </mesh>
        <mesh position={[0.072, 0.04, 0]} rotation-z={-Math.PI / 2}>
          <coneGeometry args={[0.01, 0.025, 6]} />
          <Paint color={colours.terracotta} />
        </mesh>
      </group>
    </group>
  );
};

/** A stone lantern with a pyramid roof, its light box glowing warm. */
export const StoneLantern = () => {
  return (
    <group name="stone lantern">
      <mesh castShadow position={[0, 0.025, 0]} receiveShadow>
        <cylinderGeometry args={[0.12, 0.13, 0.05, 6]} />
        <Paint color={colours.darkStone} />
      </mesh>
      <mesh castShadow position={[0, 0.16, 0]}>
        <cylinderGeometry args={[0.045, 0.055, 0.22, 6]} />
        <Paint color={colours.stone} />
      </mesh>
      <mesh castShadow position={[0, 0.285, 0]}>
        <cylinderGeometry args={[0.11, 0.09, 0.03, 6]} />
        <Paint color={colours.stone} />
      </mesh>
      <mesh position={[0, 0.355, 0]}>
        <boxGeometry args={[0.13, 0.11, 0.13]} />
        <Paint color={colours.lamp} glow={colours.lampGlow} />
      </mesh>
      <mesh castShadow position={[0, 0.455, 0]} rotation-y={Math.PI / 4}>
        <coneGeometry args={[0.17, 0.1, 4]} />
        <Paint color={colours.darkStone} />
      </mesh>
      <mesh position={[0, 0.525, 0]}>
        <sphereGeometry args={[0.025, 8, 6]} />
        <Paint color={colours.stone} />
      </mesh>
    </group>
  );
};
