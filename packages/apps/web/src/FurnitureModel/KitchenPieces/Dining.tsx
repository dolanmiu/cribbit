import { furnitureSpecs } from "@punktown/crib";

import { type BusyProps, type Morsel, Morsels } from "../Morsels";
import { Paint } from "../Paint";
import { furnitureColours as colours } from "../palette";
import { Cupboard, worktop } from "./KitchenParts";

/** How high the table's top is: at the chest of a critter sat on one of its chairs. */
const tableTop = 0.44;

/**
 * How far under where the catalogue sits a critter a chair's seat board
 * stands, so the cushion makes up the rest and the critter sinks into it a
 * touch, as it does into an armchair.
 */
const cushionDepth = 0.03;

/** Each chair's cushion, in the order the catalogue lists its seats. */
const cushions = [colours.pink, colours.butter, colours.lilac, colours.sage];

/**
 * A ladder-back chair with its seat board at `seat`, its middle on the origin
 * and its front facing +z: front legs, back posts running up from the ground,
 * the board, two rails across the back, and a cushion. Its frame is the dark
 * wood, so a chair never melts into the table's top behind it.
 */
const chair = (seat: number, cushion: string): Morsel[] => [
  { shape: "box", size: [0.32, 0.03, 0.3], at: [0, seat - 0.015, -0.01], colour: colours.darkWood },
  ...[-1, 1].flatMap((side): Morsel[] => [
    {
      shape: "box",
      size: [0.035, seat - 0.03, 0.035],
      at: [side * 0.13, (seat - 0.03) / 2, 0.11],
      colour: colours.darkWood,
    },
    {
      shape: "box",
      size: [0.035, seat + 0.32, 0.035],
      at: [side * 0.13, (seat + 0.32) / 2, -0.14],
      colour: colours.darkWood,
    },
  ]),
  { shape: "box", size: [0.3, 0.06, 0.03], at: [0, seat + 0.29, -0.14], colour: colours.wood },
  { shape: "box", size: [0.26, 0.035, 0.025], at: [0, seat + 0.18, -0.14], colour: colours.wood },
  { shape: "ball", size: [0.28, 0.05, 0.26], at: [0, seat + 0.015, 0], colour: cushion },
];

/** Where each place is laid on the table: in front of each chair, inside the table's edge. */
const places: readonly (readonly [number, number])[] = [-0.3, 0.3].flatMap((x) =>
  [-1, 1].map((side) => [x, side * 0.24] as const),
);

/** What's always on the table: the runner, a plate at each place, and a jug of flowers. */
const tableThings: readonly Morsel[] = [
  { shape: "box", size: [0.9, 0.004, 0.2], at: [0, tableTop + 0.002, 0], colour: colours.drawer },
  ...places.map(([x, z]): Morsel => ({
    shape: "can",
    size: [0.18, 0.012, 0.18],
    at: [x, tableTop + 0.006, z],
    colour: colours.paper,
  })),
  { shape: "can", size: [0.07, 0.12, 0.07], at: [0, tableTop + 0.064, 0], colour: colours.glass },
  {
    shape: "ball",
    size: [0.05, 0.05, 0.05],
    at: [-0.02, tableTop + 0.15, 0.01],
    colour: colours.pink,
  },
  {
    shape: "ball",
    size: [0.05, 0.05, 0.05],
    at: [0.025, tableTop + 0.14, -0.01],
    colour: colours.butter,
  },
  {
    shape: "ball",
    size: [0.045, 0.045, 0.045],
    at: [0, tableTop + 0.17, -0.02],
    colour: colours.lilac,
  },
];

/** A meal on every plate while the household eats: a scoop of mash, a tomato and some greens. */
const meal: readonly Morsel[] = places.flatMap(([x, z]): Morsel[] => [
  {
    shape: "ball",
    size: [0.07, 0.045, 0.07],
    at: [x - 0.02, tableTop + 0.03, z],
    colour: colours.butter,
  },
  {
    shape: "ball",
    size: [0.04, 0.04, 0.04],
    at: [x + 0.045, tableTop + 0.03, z + 0.01],
    colour: colours.terracotta,
  },
  {
    shape: "ball",
    size: [0.05, 0.025, 0.05],
    at: [x + 0.01, tableTop + 0.022, z - 0.045],
    colour: colours.sage,
  },
]);

/**
 * A long wooden table with a runner, a plate at each place and a jug of
 * flowers, and a chair drawn at each of the catalogue's seats, facing in.
 * While the household eats, there's a meal on every plate.
 */
export const DiningTable = ({ busy }: BusyProps) => {
  const { width, depth, seats } = furnitureSpecs["dining-table"];

  return (
    <group name="dining table">
      <mesh castShadow position={[0, tableTop - 0.025, 0]} receiveShadow>
        <boxGeometry args={[width, 0.05, depth]} />
        <Paint color={colours.wood} />
      </mesh>
      {[-1, 1].flatMap((side) =>
        [-1, 1].map((end) => (
          <mesh
            castShadow
            key={`${side}${end}`}
            position={[side * (width / 2 - 0.08), (tableTop - 0.05) / 2, end * (depth / 2 - 0.08)]}
          >
            <boxGeometry args={[0.07, tableTop - 0.05, 0.07]} />
            <Paint color={colours.darkWood} />
          </mesh>
        )),
      )}
      <Morsels morsels={tableThings} />
      {busy && (
        <group name="meal">
          <Morsels morsels={meal} />
        </group>
      )}
      {seats.map(({ x, z, facing, rise }, index) => (
        <group key={index} name="dining chair" position={[x, 0, z]} rotation-y={facing}>
          <Morsels morsels={chair(rise - cushionDepth, cushions[index % cushions.length])} />
        </group>
      ))}
    </group>
  );
};

/** Where the basin stands on the sink's worktop, left of the drying rack. */
const basinX = -0.12;

/** The tap behind the basin: its pipe, its spout reaching over the basin, and hot and cold. */
const tap: readonly Morsel[] = [
  { shape: "can", size: [0.035, 0.22, 0.035], at: [0, 0.11, 0], colour: colours.steel },
  {
    shape: "can",
    size: [0.03, 0.14, 0.03],
    at: [0, 0.21, 0.06],
    colour: colours.steel,
    tilt: [Math.PI / 2, 0, 0],
  },
  { shape: "can", size: [0.035, 0.03, 0.035], at: [0, 0.195, 0.13], colour: colours.steel },
  { shape: "ball", size: [0.045, 0.03, 0.045], at: [-0.06, 0.03, 0], colour: colours.pink },
  { shape: "ball", size: [0.045, 0.03, 0.045], at: [0.06, 0.03, 0], colour: colours.glass },
];

/** The drying rack: its tray, its frame, two plates standing in it and a mug. */
const dryingRack: readonly Morsel[] = [
  { shape: "box", size: [0.22, 0.015, 0.26], at: [0, 0.0075, 0], colour: colours.steel },
  ...[-1, 1].flatMap((side) =>
    [-1, 1].map((end): Morsel => ({
      shape: "box",
      size: [0.012, 0.07, 0.012],
      at: [side * 0.1, 0.05, end * 0.11],
      colour: colours.steel,
    })),
  ),
  ...[-1, 1].map((end): Morsel => ({
    shape: "box",
    size: [0.21, 0.012, 0.012],
    at: [0, 0.085, end * 0.11],
    colour: colours.steel,
  })),
  ...(
    [
      [-0.05, colours.paper],
      [-0.01, colours.lilac],
    ] as const
  ).map(([x, colour]): Morsel => ({
    shape: "can",
    size: [0.15, 0.012, 0.15],
    at: [x, 0.09, 0],
    colour,
    tilt: [0, 0, Math.PI / 2],
  })),
  { shape: "can", size: [0.07, 0.08, 0.07], at: [0.055, 0.055, 0.05], colour: colours.glass },
];

/** A few bubbles on the washing-up water. */
const bubbles: readonly Morsel[] = (
  [
    [-0.1, 0.05, 0.06],
    [0.02, -0.06, 0.05],
    [0.11, 0.07, 0.04],
    [-0.03, 0.09, 0.035],
  ] as const
).map(([x, z, size]): Morsel => ({
  shape: "ball",
  size: [size, size, size],
  at: [x, 0.085, z],
  colour: "#ffffff",
}));

/**
 * A cupboard with a steel basin on its worktop, a tap behind with pink and
 * blue for hot and cold, and a drying rack of plates and a mug beside it.
 * While someone washes up, the tap runs into a basin of bubbly water.
 */
export const Sink = ({ busy }: BusyProps) => {
  const { width, depth } = furnitureSpecs.sink;

  return (
    <group name="sink">
      <Cupboard depth={depth} doors={2} width={width} />
      <group position={[basinX, worktop, 0.02]}>
        <mesh position={[0, 0.01, 0]} receiveShadow>
          <boxGeometry args={[0.35, 0.02, 0.27]} />
          <Paint color={colours.steel} />
        </mesh>
        {[-1, 1].map((end) => (
          <mesh castShadow key={`end${end}`} position={[0, 0.06, end * 0.1475]}>
            <boxGeometry args={[0.4, 0.12, 0.025]} />
            <Paint color={colours.steel} />
          </mesh>
        ))}
        {[-1, 1].map((side) => (
          <mesh castShadow key={`side${side}`} position={[side * 0.1875, 0.06, 0]}>
            <boxGeometry args={[0.025, 0.12, 0.27]} />
            <Paint color={colours.steel} />
          </mesh>
        ))}
        {busy && (
          <group name="water">
            <mesh position={[0, 0.05, 0]}>
              <boxGeometry args={[0.35, 0.06, 0.27]} />
              <Paint color={colours.glass} />
            </mesh>
            <Morsels morsels={bubbles} />
          </group>
        )}
      </group>
      <group position={[basinX, worktop, -0.2]}>
        <Morsels morsels={tap} />
        {busy && (
          <mesh name="tap running" position={[0, 0.13, 0.13]}>
            <cylinderGeometry args={[0.008, 0.008, 0.1, 6]} />
            <Paint color={colours.glass} />
          </mesh>
        )}
      </group>
      <group position={[0.25, worktop, 0.02]}>
        <Morsels morsels={dryingRack} />
      </group>
    </group>
  );
};
