import { useFrame } from "@react-three/fiber";
import { type ReactNode, useContext, useRef } from "react";
import type { Group } from "three";

import { placedPlants, type PlantPlace } from "@punktown/crib";
import type { AquaticPlantKind } from "@punktown/models";

import { HeldStill } from "../heldStill";
import { Paint } from "../Paint";
import { furnitureColours as colours } from "../palette";

/**
 * Where a tank's plants go, by where each grows: spots across (`x`) and
 * from back to front (`z`) on its floor, taken in turn. A tank lists as many
 * for each place as it has room for plants, so a tank of moss balls still
 * puts each in a spot of its own.
 */
export type PlantSpots = Readonly<Record<PlantPlace, readonly (readonly [number, number])[]>>;

/** How tall each plant grows, as a share of the water's depth. */
const tallness: Readonly<Record<AquaticPlantKind, number>> = {
  eelgrass: 0.85,
  hornwort: 0.7,
  "red-ludwigia": 0.62,
  "amazon-sword": 0.5,
  "java-fern": 0.42,
  "moss-ball": 0,
  "water-lily": 1,
};

/** What a plant is drawn from: how tall it grows, and how deep the water is to its top. */
type PlantShape = { readonly tall: number; readonly depth: number };

/** A leaf: a flattened egg `long` and `wide`, standing on its stalk end, leaning by `lean`. */
const Leaf = ({
  long,
  wide,
  lean,
  turn,
  colour,
}: {
  readonly long: number;
  readonly wide: number;
  readonly lean: number;
  readonly turn: number;
  readonly colour: string;
}) => {
  return (
    <group rotation-y={turn}>
      <group rotation-z={lean}>
        <mesh position={[0, long / 2, 0]} scale={[wide, long / 2, wide * 0.3]}>
          <sphereGeometry args={[1, 8, 6]} />
          <Paint color={colour} />
        </mesh>
      </group>
    </group>
  );
};

/** Long ribbons of eelgrass, reaching nearly to the top. */
const Eelgrass = ({ tall }: PlantShape) => (
  <>
    {[-0.3, 0, 0.25].map((lean, index) => (
      <mesh
        key={lean}
        position={[lean * 0.08, (tall * (1 - index * 0.12)) / 2, 0]}
        rotation={[0, index * 0.9, lean * 0.4]}
      >
        <boxGeometry args={[0.022, tall * (1 - index * 0.12), 0.004]} />
        <Paint color={colours.eelgrass} />
      </mesh>
    ))}
  </>
);

/** A stem of hornwort, bushy with whorls of needles all the way up. */
const Hornwort = ({ tall }: PlantShape) => (
  <>
    <mesh position={[0, tall / 2, 0]}>
      <cylinderGeometry args={[0.005, 0.007, tall, 5]} />
      <Paint color={colours.hornwort} />
    </mesh>
    {[0.3, 0.5, 0.7, 0.9].map((up) => (
      <mesh key={up} position={[0, tall * up, 0]} scale={[1, 0.55, 1]}>
        <icosahedronGeometry args={[0.032 - up * 0.012, 0]} />
        <Paint color={colours.hornwort} />
      </mesh>
    ))}
  </>
);

/** Two stems of ludwigia, their paired leaves blushing red. */
const RedLudwigia = ({ tall }: PlantShape) => (
  <>
    {[-0.018, 0.018].map((x, stem) => (
      <group key={x} position={[x, 0, 0]}>
        <mesh position={[0, (tall * (1 - stem * 0.2)) / 2, 0]}>
          <cylinderGeometry args={[0.004, 0.005, tall * (1 - stem * 0.2), 5]} />
          <Paint color={colours.hornwort} />
        </mesh>
        {[0.4, 0.65, 0.88].map((up) =>
          [-1, 1].map((side) => (
            <mesh
              key={`${up}${side}`}
              position={[side * 0.016, tall * up * (1 - stem * 0.2), 0]}
              scale={[1.6, 0.6, 0.8]}
            >
              <sphereGeometry args={[0.012, 8, 6]} />
              <Paint color={colours.ludwigia} />
            </mesh>
          )),
        )}
      </group>
    ))}
  </>
);

/** An Amazon sword: broad leaves fanning out from its middle. */
const AmazonSword = ({ tall }: PlantShape) => (
  <>
    {[0, 1, 2, 3, 4].map((index) => (
      <Leaf
        colour={colours.swordLeaf}
        key={index}
        lean={0.25 + (index % 2) * 0.2}
        long={tall * (0.8 + (index % 3) * 0.1)}
        turn={index * 1.26}
        wide={0.026}
      />
    ))}
  </>
);

/** A Java fern's dark fronds, tied to a bit of driftwood. */
const JavaFern = ({ tall }: PlantShape) => (
  <>
    <mesh position={[0, 0.018, 0]} rotation-z={Math.PI / 2}>
      <cylinderGeometry args={[0.016, 0.02, 0.13, 6]} />
      <Paint color={colours.driftwood} />
    </mesh>
    {[-0.5, 0, 0.45].map((lean, index) => (
      <group key={lean} position={[lean * 0.06, 0.03, 0]}>
        <Leaf
          colour={colours.fern}
          lean={lean}
          long={tall * (1 - Math.abs(lean) * 0.4)}
          turn={index * 0.5}
          wide={0.022}
        />
      </group>
    ))}
  </>
);

/** A moss ball, round and soft, sat on the gravel. */
const MossBall = () => (
  <mesh position={[0, 0.032, 0]}>
    <sphereGeometry args={[0.034, 12, 9]} />
    <Paint color={colours.mossBall} />
  </mesh>
);

/** A water lily: a pad floating on the surface with a pink flower, on a stem from the floor. */
const WaterLily = ({ depth }: PlantShape) => (
  <>
    <mesh position={[0, depth / 2, 0]}>
      <cylinderGeometry args={[0.003, 0.003, depth, 4]} />
      <Paint color={colours.hornwort} />
    </mesh>
    <mesh position={[0, depth + 0.003, 0]}>
      <cylinderGeometry args={[0.07, 0.07, 0.005, 16, 1, false, 0.3, Math.PI * 2 - 0.6]} />
      <Paint color={colours.lilyPad} />
    </mesh>
    <group position={[0.018, depth + 0.012, 0.01]}>
      {[0, 1, 2, 3, 4].map((petal) => (
        <group key={petal} rotation-y={petal * 1.26}>
          <mesh position={[0.012, 0.008, 0]} rotation-z={-0.7}>
            <coneGeometry args={[0.009, 0.03, 5]} />
            <Paint color={colours.lilyFlower} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.008, 0]}>
        <sphereGeometry args={[0.007, 6, 5]} />
        <Paint color={colours.butter} />
      </mesh>
    </group>
  </>
);

const shapes: Readonly<Record<AquaticPlantKind, (shape: PlantShape) => ReactNode>> = {
  eelgrass: Eelgrass,
  hornwort: Hornwort,
  "red-ludwigia": RedLudwigia,
  "amazon-sword": AmazonSword,
  "java-fern": JavaFern,
  "moss-ball": MossBall,
  "water-lily": WaterLily,
};

/** A plant rooted at a spot, swaying in the current unless motion is held still. */
const Rooted = ({
  at,
  sways,
  seed,
  children,
}: {
  readonly at: readonly [number, number];
  readonly sways: boolean;
  readonly seed: number;
  readonly children: ReactNode;
}) => {
  const plant = useRef<Group>(null);
  const still = useContext(HeldStill);

  useFrame(({ clock }) => {
    if (plant.current !== null && sways) {
      plant.current.rotation.z = still ? 0 : 0.1 * Math.sin(clock.elapsedTime * 1.2 + seed * 1.7);
    }
  });

  return (
    <group position={[at[0], 0, at[1]]} ref={plant}>
      {children}
    </group>
  );
};

/**
 * The plants growing in an aquarium, each where it grows: tall ones along
 * the back, bushy ones in the middle, moss balls at the front and lilies
 * floating on top, `depth` above the floor. Those rooted in the water sway.
 */
export const Planted = ({
  plants,
  spots,
  depth,
}: {
  readonly plants: readonly AquaticPlantKind[];
  readonly spots: PlantSpots;
  readonly depth: number;
}) => {
  return (
    <group name="plants">
      {placedPlants(plants).map(({ kind, place, nth }, index) => {
        const Shape = shapes[kind];
        const room = spots[place];

        return (
          <Rooted
            at={room[nth % room.length]}
            key={index}
            seed={index}
            sways={place === "back" || place === "middle"}
          >
            <Shape depth={depth} tall={depth * tallness[kind]} />
          </Rooted>
        );
      })}
    </group>
  );
};
