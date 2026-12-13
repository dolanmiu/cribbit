import { furnitureSpecs } from "@cribbit/crib";

import { Paint } from "../Paint";
import { furnitureColours as colours } from "../palette";
import { type BusyProps, type Morsel, Morsels } from "./KitchenParts";

/** How tall the fridge's body stands under its rounded top, so it's the tallest thing in a kitchen. */
const fridgeTall = 1.1;

/** How round the fridge's top edges are, so it reads as a soft old fridge rather than a crate. */
const fridgeRound = 0.08;

/** Where the freezer compartment starts, over the main door. */
const freezerLine = 0.84;

/** How far the fridge door swings while someone looks in: well open, short of flat. */
const doorSwing = 1.1;

/**
 * What's in the fridge, from the floor up, seen while its door is open. It's
 * kept to the front of each shelf, where the camera can see in under the
 * shelf above.
 */
const fridgeFood: readonly Morsel[] = [
  { shape: "ball", size: [0.15, 0.12, 0.15], at: [-0.13, 0.14, 0.15], colour: colours.sage },
  { shape: "can", size: [0.12, 0.08, 0.12], at: [0.08, 0.12, 0.17], colour: colours.pink },
  { shape: "box", size: [0.08, 0.17, 0.08], at: [-0.21, 0.435, 0.13], colour: colours.paper },
  { shape: "box", size: [0.04, 0.025, 0.04], at: [-0.21, 0.532, 0.13], colour: colours.glass },
  { shape: "box", size: [0.12, 0.06, 0.09], at: [-0.06, 0.38, 0.17], colour: colours.butter },
  { shape: "can", size: [0.09, 0.09, 0.09], at: [0.1, 0.395, 0.16], colour: colours.terracotta },
  { shape: "can", size: [0.095, 0.025, 0.095], at: [0.1, 0.452, 0.16], colour: colours.paper },
  ...[-0.22, -0.16, -0.1].map((x): Morsel => ({
    shape: "ball",
    size: [0.05, 0.065, 0.05],
    at: [x, 0.643, 0.18],
    colour: colours.paper,
  })),
  { shape: "ball", size: [0.08, 0.08, 0.08], at: [0.01, 0.65, 0.17], colour: colours.terracotta },
  { shape: "can", size: [0.07, 0.16, 0.07], at: [0.13, 0.69, 0.12], colour: colours.sage },
];

/** A box's size and where its middle sits, each along x, y and z. */
type Slab = readonly [readonly [number, number, number], readonly [number, number, number]];

/** The bottles in the door's rack, around its hinge, seen while it's open. */
const doorBottles: readonly Morsel[] = (
  [
    [0.18, colours.glass],
    [0.3, colours.pink],
    [0.42, colours.paper],
  ] as const
).map(([x, colour]): Morsel => ({
  shape: "can",
  size: [0.06, 0.14, 0.06],
  at: [x, -0.04, -0.04],
  colour,
}));

/**
 * A tall cream fridge with a rounded top and pale sage doors, a freezer over
 * the main door. While someone looks in, its door swings open on the left,
 * away from the camera, showing a lit lining and two frosted shelves of food.
 */
export const Fridge = ({ busy }: BusyProps) => {
  const { width, depth } = furnitureSpecs.fridge;
  const body = depth - 0.04;
  const front = depth / 2 - 0.04;
  const wall = (0.02 + freezerLine) / 2;
  const inside = freezerLine - 0.08;
  const middle = (0.08 + freezerLine) / 2;
  const lining: readonly Slab[] = [
    [
      [width - 0.08, inside, 0.01],
      [0, middle, -depth / 2 + 0.045],
    ],
    [
      [0.01, inside, body - 0.04],
      [-(width / 2 - 0.045), middle, 0],
    ],
    [
      [0.01, inside, body - 0.04],
      [width / 2 - 0.045, middle, 0],
    ],
    [
      [width - 0.08, 0.01, body - 0.04],
      [0, 0.085, 0],
    ],
  ];

  return (
    <group name="fridge">
      <mesh position={[0, 0.01, -0.02]}>
        <boxGeometry args={[width - 0.1, 0.02, body - 0.08]} />
        <Paint color={colours.leaf} />
      </mesh>
      <mesh castShadow position={[0, 0.05, -0.02]} receiveShadow>
        <boxGeometry args={[width, 0.06, body]} />
        <Paint color={colours.enamel} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh castShadow key={side} position={[side * (width / 2 - 0.02), wall, -0.02]}>
          <boxGeometry args={[0.04, freezerLine - 0.02, body]} />
          <Paint color={colours.enamel} />
        </mesh>
      ))}
      <mesh castShadow position={[0, wall, -depth / 2 + 0.02]}>
        <boxGeometry args={[width, freezerLine - 0.02, 0.04]} />
        <Paint color={colours.enamel} />
      </mesh>
      <mesh castShadow position={[0, (freezerLine + fridgeTall) / 2, -0.02]}>
        <boxGeometry args={[width, fridgeTall - freezerLine, body]} />
        <Paint color={colours.enamel} />
      </mesh>
      <mesh castShadow position={[0, fridgeTall + fridgeRound / 2, -0.02]}>
        <boxGeometry args={[width, fridgeRound, body - 2 * fridgeRound]} />
        <Paint color={colours.enamel} />
      </mesh>
      {[-1, 1].map((end) => (
        <mesh
          castShadow
          key={end}
          position={[0, fridgeTall, -0.02 + end * (body / 2 - fridgeRound)]}
          rotation-z={Math.PI / 2}
        >
          <cylinderGeometry args={[fridgeRound, fridgeRound, width, 12]} />
          <Paint color={colours.enamel} />
        </mesh>
      ))}
      <mesh position={[0, (freezerLine + fridgeTall) / 2, front + 0.02]}>
        <boxGeometry args={[width - 0.02, fridgeTall - freezerLine - 0.03, 0.04]} />
        <Paint color={colours.drawer} />
      </mesh>
      <mesh position={[width / 2 - 0.08, freezerLine + 0.08, front + 0.055]}>
        <boxGeometry args={[0.03, 0.1, 0.03]} />
        <Paint color={colours.steel} />
      </mesh>
      <group
        name={busy ? "fridge door open" : "fridge door"}
        position={[-width / 2 + 0.01, (0.06 + freezerLine - 0.015) / 2, front]}
        rotation-y={busy ? -doorSwing : 0}
      >
        <mesh castShadow position={[width / 2 - 0.01, 0, 0.02]}>
          <boxGeometry args={[width - 0.02, freezerLine - 0.075, 0.04]} />
          <Paint color={colours.drawer} />
        </mesh>
        <mesh position={[width - 0.09, 0.2, 0.055]}>
          <boxGeometry args={[0.03, 0.24, 0.03]} />
          <Paint color={colours.steel} />
        </mesh>
        {busy && (
          <>
            <mesh position={[0.3, -0.12, -0.04]}>
              <boxGeometry args={[width - 0.16, 0.02, 0.06]} />
              <Paint color={colours.glass} />
            </mesh>
            <Morsels morsels={doorBottles} />
          </>
        )}
      </group>
      {busy && (
        <group name="fridge inside lit">
          {lining.map(([[wide, tall, deep], [x, y, z]], index) => (
            <mesh key={index} position={[x, y, z]}>
              <boxGeometry args={[wide, tall, deep]} />
              <Paint color={colours.paper} glow={colours.lamp} />
            </mesh>
          ))}
          {[0.34, 0.6].map((y) => (
            <mesh key={y} position={[0, y, -0.02]}>
              <boxGeometry args={[width - 0.08, 0.02, body - 0.1]} />
              <Paint color={colours.frost} />
            </mesh>
          ))}
          <Morsels morsels={fridgeFood} />
        </group>
      )}
    </group>
  );
};

/** How high the freezer's rim stands: a chest, about a critter's waist. */
const freezerRim = 0.5;

/** How far the freezer lid lifts while someone rummages in it. */
const lidLift = 1.25;

/** The frozen things showing above the frost while the lid is up. */
const frozenFood: readonly Morsel[] = [
  {
    shape: "box",
    size: [0.18, 0.04, 0.13],
    at: [-0.24, 0.465, 0.06],
    colour: colours.sage,
    tilt: [0, 0.3, 0.1],
  },
  { shape: "can", size: [0.14, 0.08, 0.14], at: [0.04, 0.48, -0.08], colour: colours.pink },
  { shape: "can", size: [0.145, 0.015, 0.145], at: [0.04, 0.525, -0.08], colour: colours.paper },
  {
    shape: "box",
    size: [0.14, 0.05, 0.1],
    at: [0.26, 0.47, 0.08],
    colour: colours.lilac,
    tilt: [0, -0.2, 0],
  },
  { shape: "ball", size: [0.12, 0.05, 0.1], at: [-0.04, 0.45, 0.12], colour: "#ffffff" },
];

/**
 * A cream chest freezer with a pale sage lid. While someone rummages in it the
 * lid stands up on its hinge at the back, and the inside shows frosty pale
 * blue, with a bag of peas and a tub of ice cream poking out.
 */
export const Freezer = ({ busy }: BusyProps) => {
  const { width, depth } = furnitureSpecs.freezer;

  return (
    <group name="freezer">
      <mesh position={[0, 0.02, 0]}>
        <boxGeometry args={[width - 0.08, 0.04, depth - 0.08]} />
        <Paint color={colours.leaf} />
      </mesh>
      <mesh castShadow position={[0, 0.24, 0]} receiveShadow>
        <boxGeometry args={[width, 0.4, depth]} />
        <Paint color={colours.enamel} />
      </mesh>
      {[-1, 1].map((end) => (
        <mesh castShadow key={`end${end}`} position={[0, 0.47, end * (depth / 2 - 0.02)]}>
          <boxGeometry args={[width, 0.06, 0.04]} />
          <Paint color={colours.enamel} />
        </mesh>
      ))}
      {[-1, 1].map((side) => (
        <mesh castShadow key={`side${side}`} position={[side * (width / 2 - 0.02), 0.47, 0]}>
          <boxGeometry args={[0.04, 0.06, depth - 0.08]} />
          <Paint color={colours.enamel} />
        </mesh>
      ))}
      <mesh position={[width / 2 - 0.16, 0.34, depth / 2 + 0.005]}>
        <boxGeometry args={[0.16, 0.07, 0.01]} />
        <Paint color={colours.frost} />
      </mesh>
      <group
        name={busy ? "freezer lid up" : "freezer lid"}
        position={[0, freezerRim, -depth / 2]}
        rotation-x={busy ? -lidLift : 0}
      >
        <mesh castShadow position={[0, 0.025, depth / 2]}>
          <boxGeometry args={[width + 0.01, 0.05, depth + 0.01]} />
          <Paint color={colours.drawer} />
        </mesh>
        <mesh position={[0, 0.02, depth + 0.02]}>
          <boxGeometry args={[0.22, 0.03, 0.03]} />
          <Paint color={colours.steel} />
        </mesh>
      </group>
      {busy && (
        <group name="freezer frost">
          <mesh position={[0, 0.445, 0]}>
            <boxGeometry args={[width - 0.08, 0.01, depth - 0.08]} />
            <Paint color={colours.frost} />
          </mesh>
          <Morsels morsels={frozenFood} />
        </group>
      )}
    </group>
  );
};
