import { furnitureSpecs } from "@punktown/crib";

import { type BusyProps, type Morsel, Morsels } from "../Morsels";
import { Paint } from "../Paint";
import { furnitureColours as colours } from "../palette";
import { Cupboard, worktop } from "./KitchenParts";

/** The top of the counter's chopping board, which the knife and carrot lie on. */
const boardTop = worktop + 0.025;

/** What's always on the counter: the chopping board, two tomatoes, a cabbage and a pot of spoons. */
const counterThings: readonly Morsel[] = [
  {
    shape: "box",
    size: [0.38, 0.025, 0.25],
    at: [-0.12, worktop + 0.0125, 0.04],
    colour: colours.wood,
  },
  {
    shape: "ball",
    size: [0.08, 0.07, 0.08],
    at: [0.17, worktop + 0.035, 0.1],
    colour: colours.terracotta,
  },
  {
    shape: "ball",
    size: [0.03, 0.015, 0.03],
    at: [0.17, worktop + 0.072, 0.1],
    colour: colours.sage,
  },
  {
    shape: "ball",
    size: [0.07, 0.06, 0.07],
    at: [0.26, worktop + 0.03, 0.16],
    colour: colours.terracotta,
  },
  {
    shape: "ball",
    size: [0.15, 0.13, 0.15],
    at: [0.22, worktop + 0.065, -0.1],
    colour: colours.sage,
  },
  {
    shape: "can",
    size: [0.09, 0.12, 0.09],
    at: [0.39, worktop + 0.06, -0.19],
    colour: colours.terracotta,
  },
  {
    shape: "box",
    size: [0.02, 0.2, 0.015],
    at: [0.375, worktop + 0.15, -0.19],
    colour: colours.darkWood,
    tilt: [0, 0, 0.15],
  },
  {
    shape: "box",
    size: [0.02, 0.19, 0.015],
    at: [0.405, worktop + 0.145, -0.185],
    colour: colours.wood,
    tilt: [0.1, 0, -0.15],
  },
];

/** A knife, blade and handle, laid along x from its middle. */
const knife: readonly Morsel[] = [
  { shape: "box", size: [0.15, 0.006, 0.03], at: [-0.04, 0.003, 0], colour: colours.steel },
  { shape: "box", size: [0.07, 0.016, 0.024], at: [0.07, 0.008, 0], colour: colours.darkWood },
];

/** A carrot lying on the board, `long`, its point towards -x and its leaves at x = -0.06. */
const carrot = (long: number): Morsel[] => [
  {
    shape: "cone",
    size: [0.045, long, 0.045],
    at: [-0.09 - long / 2, boardTop + 0.022, -0.01],
    colour: colours.ember,
    tilt: [0, 0, Math.PI / 2],
  },
  {
    shape: "cone",
    size: [0.05, 0.07, 0.05],
    at: [-0.055, boardTop + 0.025, -0.01],
    colour: colours.sage,
    tilt: [0, 0, -Math.PI / 2],
  },
];

/** The rounds cut off the carrot while someone chops. */
const carrotSlices: readonly Morsel[] = (
  [
    [-0.28, 0.03],
    [-0.25, -0.04],
    [-0.23, 0.07],
    [-0.29, -0.06],
  ] as const
).map(([x, z]): Morsel => ({
  shape: "can",
  size: [0.04, 0.012, 0.04],
  at: [x, boardTop + 0.006, z],
  colour: colours.ember,
}));

/**
 * A sage cupboard run with drawers and a stone worktop, a wooden chopping
 * board on it with a knife and a carrot, tomatoes and a cabbage beside it.
 * While someone chops, the carrot is half cut into rounds.
 */
export const KitchenCounter = ({ busy }: BusyProps) => {
  const { width, depth } = furnitureSpecs["kitchen-counter"];

  return (
    <group name="kitchen counter">
      <Cupboard depth={depth} doors={2} drawers width={width} />
      <Morsels morsels={counterThings} />
      <group position={[-0.04, boardTop, 0.11]} rotation-y={0.35}>
        <Morsels morsels={knife} />
      </group>
      {busy ? (
        <group name="chopped carrot">
          <Morsels morsels={[...carrot(0.1), ...carrotSlices]} />
        </group>
      ) : (
        <group name="carrot">
          <Morsels morsels={carrot(0.18)} />
        </group>
      )}
    </group>
  );
};

/** How far the mixer's head tips back while nobody's using it. */
const headTilt = 0.45;

/** The eggs and the milk jug beside the mixer. */
const bakingThings: readonly Morsel[] = [
  {
    shape: "ball",
    size: [0.05, 0.065, 0.05],
    at: [0.2, worktop + 0.032, 0.14],
    colour: colours.paper,
  },
  {
    shape: "ball",
    size: [0.05, 0.065, 0.05],
    at: [0.24, worktop + 0.032, 0.09],
    colour: colours.paper,
  },
  {
    shape: "can",
    size: [0.08, 0.13, 0.08],
    at: [-0.2, worktop + 0.065, -0.13],
    colour: colours.paper,
  },
  {
    shape: "can",
    size: [0.084, 0.04, 0.084],
    at: [-0.2, worktop + 0.09, -0.13],
    colour: colours.glass,
  },
];

/**
 * A pink stand mixer on a small worktop, eggs and a jug of milk beside it.
 * Idle, its head is tipped back off an empty bowl; while someone mixes, the
 * head is down with its beater in a bowl of batter.
 */
export const StandMixer = ({ busy }: BusyProps) => {
  const { width, depth } = furnitureSpecs.mixer;

  return (
    <group name="stand mixer">
      <Cupboard depth={depth} doors={1} drawers width={width} />
      <Morsels morsels={bakingThings} />
      <group position={[0, worktop, -0.02]}>
        <mesh castShadow position={[0, 0.02, 0]}>
          <boxGeometry args={[0.2, 0.04, 0.3]} />
          <Paint color={colours.pink} />
        </mesh>
        <mesh castShadow position={[0, 0.18, -0.1]}>
          <boxGeometry args={[0.1, 0.28, 0.1]} />
          <Paint color={colours.pink} />
        </mesh>
        <mesh castShadow position={[0, 0.105, 0.04]}>
          <cylinderGeometry args={[0.1, 0.065, 0.13, 14]} />
          <Paint color={colours.steel} />
        </mesh>
        {busy && (
          <mesh name="batter" position={[0, 0.172, 0.04]}>
            <cylinderGeometry args={[0.088, 0.088, 0.012, 14]} />
            <Paint color={colours.butter} />
          </mesh>
        )}
        <group
          name={busy ? "mixer head down" : "mixer head up"}
          position={[0, 0.32, -0.1]}
          rotation-x={busy ? 0 : -headTilt}
        >
          <mesh castShadow position={[0, 0, 0.1]} rotation-x={Math.PI / 2}>
            <cylinderGeometry args={[0.065, 0.065, 0.3, 12]} />
            <Paint color={colours.pink} />
          </mesh>
          {[-0.05, 0.25].map((z) => (
            <mesh key={z} position={[0, 0, z]}>
              <sphereGeometry args={[0.065, 12, 8]} />
              <Paint color={colours.pink} />
            </mesh>
          ))}
          <mesh position={[0, 0, 0.02]} rotation-x={Math.PI / 2}>
            <cylinderGeometry args={[0.069, 0.069, 0.03, 12]} />
            <Paint color={colours.paper} />
          </mesh>
          <mesh position={[0, -0.11, 0.14]} rotation-x={Math.PI}>
            <coneGeometry args={[0.035, 0.1, 6]} />
            <Paint color={colours.steel} />
          </mesh>
        </group>
      </group>
    </group>
  );
};
