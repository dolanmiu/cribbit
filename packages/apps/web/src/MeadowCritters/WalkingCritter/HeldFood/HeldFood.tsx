import type { ComponentType } from "react";

import type { Holding } from "../../../critters/places/kitchenPlaces";

/** The colours of what a critter carries, in the meadow's own palette. */
const colours = {
  paper: "#e8d3a6",
  leaf: "#86b57f",
  carrot: "#e9965a",
  tomato: "#e27a6e",
  bowl: "#f6f1e4",
  batter: "#f2d488",
  pan: "#c4693f",
  handle: "#5b4636",
  plate: "#fffdf6",
  rim: "#9cc3c8",
  food: "#e3a04f",
  greens: "#7fae6f",
  smudge: "#c9b79a",
} as const;

/** A paper bag of groceries, with a leek and a carrot poking out. */
const Groceries = () => (
  <group>
    <mesh castShadow position={[0, 0.07, 0]}>
      <boxGeometry args={[0.2, 0.15, 0.13]} />
      <meshToonMaterial color={colours.paper} />
    </mesh>
    <mesh position={[-0.05, 0.19, 0]} rotation={[0, 0, 0.25]}>
      <cylinderGeometry args={[0.018, 0.018, 0.14, 6]} />
      <meshToonMaterial color={colours.leaf} />
    </mesh>
    <mesh position={[0.04, 0.17, 0.02]} rotation={[0, 0, -0.3]}>
      <coneGeometry args={[0.022, 0.11, 6]} />
      <meshToonMaterial color={colours.carrot} />
    </mesh>
    <mesh position={[0.02, 0.16, -0.03]}>
      <sphereGeometry args={[0.035, 8, 6]} />
      <meshToonMaterial color={colours.tomato} />
    </mesh>
  </group>
);

/** A mixing bowl of what was got ready. */
const Bowl = () => (
  <group>
    <mesh castShadow position={[0, 0.05, 0]}>
      <cylinderGeometry args={[0.11, 0.07, 0.09, 12]} />
      <meshToonMaterial color={colours.bowl} />
    </mesh>
    <mesh position={[0, 0.093, 0]}>
      <cylinderGeometry args={[0.1, 0.1, 0.01, 12]} />
      <meshToonMaterial color={colours.batter} />
    </mesh>
  </group>
);

/** A pan off the stove, its handle out to one side. */
const Pan = () => (
  <group>
    <mesh castShadow position={[0, 0.03, 0]}>
      <cylinderGeometry args={[0.11, 0.1, 0.05, 12]} />
      <meshToonMaterial color={colours.pan} />
    </mesh>
    <mesh position={[0, 0.057, 0]}>
      <cylinderGeometry args={[0.095, 0.095, 0.008, 12]} />
      <meshToonMaterial color={colours.food} />
    </mesh>
    <mesh position={[0.17, 0.04, 0]} rotation={[0, 0, Math.PI / 2]}>
      <cylinderGeometry args={[0.014, 0.014, 0.13, 6]} />
      <meshToonMaterial color={colours.handle} />
    </mesh>
  </group>
);

/** A plate, full of the meal or left with crumbs and smudges. */
const Plate = ({ full }: { readonly full: boolean }) => (
  <group>
    <mesh castShadow position={[0, 0.012, 0]}>
      <cylinderGeometry args={[0.13, 0.1, 0.024, 14]} />
      <meshToonMaterial color={colours.plate} />
    </mesh>
    <mesh position={[0, 0.025, 0]}>
      <torusGeometry args={[0.115, 0.008, 4, 18]} />
      <meshToonMaterial color={colours.rim} />
    </mesh>
    {full ? (
      <>
        <mesh position={[-0.02, 0.045, 0]} scale={[1, 0.55, 1]}>
          <sphereGeometry args={[0.065, 10, 8]} />
          <meshToonMaterial color={colours.food} />
        </mesh>
        <mesh position={[0.055, 0.04, 0.03]} scale={[1, 0.6, 1]}>
          <sphereGeometry args={[0.035, 8, 6]} />
          <meshToonMaterial color={colours.greens} />
        </mesh>
      </>
    ) : (
      [-0.04, 0.03].map((x) => (
        <mesh key={x} position={[x, 0.026, x / 2]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.025, 8]} />
          <meshToonMaterial color={colours.smudge} />
        </mesh>
      ))
    )}
  </group>
);

const looks: Readonly<Record<Holding, ComponentType>> = {
  groceries: Groceries,
  bowl: Bowl,
  pan: Pan,
  plate: () => <Plate full />,
  "dirty-plate": () => <Plate full={false} />,
};

/**
 * What a critter making a meal carries in front of it from one step to the
 * next, small enough to read as held in its paws: a bag of groceries, a
 * bowl, a pan, a full plate or a dirty one. It stands on the origin; the
 * critter holds it out at its middle.
 */
export const HeldFood = ({ holding }: { readonly holding: Holding }) => {
  const Look = looks[holding];

  return (
    <group name={`holding ${holding}`}>
      <Look />
    </group>
  );
};
