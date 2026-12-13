import { furnitureSpecs } from "@cribbit/crib";

import { Paint } from "../Paint";
import { furnitureColours as colours } from "../palette";
import { type BusyProps, type Morsel, Morsels } from "./KitchenParts";

/**
 * How far forward of the shelves' middle the pantry's stock stands, so the
 * camera sees it under the shelf above.
 */
const stood = 0.06;

/** A glass jar of something `tall`, standing at `x` on a shelf whose top is `y`, its lid on. */
const jar = (x: number, y: number, fill: string, lid: string, tall = 0.13): Morsel[] => [
  { shape: "can", size: [0.09, tall, 0.09], at: [x, y + tall / 2, stood], colour: fill },
  { shape: "can", size: [0.096, 0.025, 0.096], at: [x, y + tall + 0.0125, stood], colour: lid },
];

/** A tin with a coloured label round it. */
const tin = (x: number, y: number, label: string): Morsel[] => [
  { shape: "can", size: [0.08, 0.11, 0.08], at: [x, y + 0.055, stood], colour: colours.steel },
  { shape: "can", size: [0.085, 0.06, 0.085], at: [x, y + 0.055, stood], colour: label },
];

/** A paper bag of flour or rice, a band printed round it and its top folded over. */
const bag = (x: number, y: number, paper: string, band: string): Morsel[] => [
  { shape: "box", size: [0.15, 0.2, 0.11], at: [x, y + 0.1, stood], colour: paper },
  { shape: "box", size: [0.155, 0.05, 0.115], at: [x, y + 0.08, stood], colour: band },
  { shape: "box", size: [0.16, 0.025, 0.05], at: [x, y + 0.21, stood], colour: paper },
];

/** Where the pantry's shelves are, from the bottom up, by the height of their tops. */
const shelfTops = [0.065, 0.365, 0.665, 0.965];

/** What stands on the pantry's shelves, bottom to top, all but the honey jar. */
const pantryStock: readonly Morsel[] = [
  ...bag(-0.24, 0.065, colours.paper, colours.sage),
  ...bag(-0.06, 0.065, colours.butter, colours.terracotta),
  { shape: "can", size: [0.2, 0.08, 0.16], at: [0.2, 0.105, stood], colour: colours.darkWood },
  ...[-0.05, 0, 0.05].map((x): Morsel => ({
    shape: "ball",
    size: [0.06, 0.05, 0.06],
    at: [0.2 + x, 0.155, stood + x * 0.6],
    colour: colours.wood,
  })),
  ...jar(-0.12, 0.365, colours.pink, colours.paper, 0.12),
  ...jar(0.01, 0.365, colours.sage, colours.butter, 0.16),
  ...tin(0.15, 0.365, colours.terracotta),
  ...tin(0.25, 0.365, colours.glass),
  ...tin(-0.24, 0.665, colours.lilac),
  ...tin(-0.14, 0.665, colours.glass),
  ...tin(-0.19, 0.775, colours.terracotta),
  {
    shape: "box",
    size: [0.14, 0.22, 0.07],
    at: [0.04, 0.775, stood - 0.03],
    colour: colours.butter,
  },
  ...jar(0.22, 0.665, colours.lilac, colours.paper, 0.15),
  ...[colours.terracotta, colours.butter, colours.sage, colours.lilac, colours.pink].flatMap(
    (fill, index) => jar(-0.26 + index * 0.13, 0.965, fill, colours.darkWood, 0.08),
  ),
];

/**
 * A tall wooden pantry of open shelves, sage at its top, foot and back like
 * the kitchen's cupboards, so it never passes for the bookshelf: bags of
 * flour and rice and a basket of potatoes at the bottom, jars and tins
 * above, spices at the top. While someone takes something out, the honey jar
 * comes forward to the shelf's edge, as a book does from the bookshelf.
 */
export const Pantry = ({ busy }: BusyProps) => {
  const { width, depth } = furnitureSpecs.pantry;

  return (
    <group name="pantry">
      {[-1, 1].map((side) => (
        <mesh castShadow key={side} position={[side * (width / 2 - 0.025), 0.56, 0]}>
          <boxGeometry args={[0.05, 1.12, depth]} />
          <Paint color={colours.wood} />
        </mesh>
      ))}
      <mesh castShadow position={[0, 0.56, -depth / 2 + 0.01]}>
        <boxGeometry args={[width - 0.1, 1.12, 0.02]} />
        <Paint color={colours.cabinet} />
      </mesh>
      <mesh castShadow position={[0, 1.14, 0.005]}>
        <boxGeometry args={[width + 0.04, 0.05, depth + 0.03]} />
        <Paint color={colours.cabinet} />
      </mesh>
      <mesh position={[0, 0.0175, depth / 2 - 0.02]}>
        <boxGeometry args={[width - 0.1, 0.035, 0.02]} />
        <Paint color={colours.cabinet} />
      </mesh>
      {shelfTops.map((top) => (
        <mesh castShadow key={top} position={[0, top - 0.015, 0]} receiveShadow>
          <boxGeometry args={[width - 0.1, 0.03, depth - 0.02]} />
          <Paint color={colours.wood} />
        </mesh>
      ))}
      <Morsels morsels={pantryStock} />
      <group name={busy ? "jar out" : "jar"} position={[0, 0, busy ? 0.11 : 0]}>
        <Morsels morsels={jar(-0.25, 0.365, colours.butter, colours.terracotta, 0.15)} />
      </group>
    </group>
  );
};
