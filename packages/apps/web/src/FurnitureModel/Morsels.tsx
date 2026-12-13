import { Paint } from "./Paint";

/** A piece someone can be using, which shows it while they are. */
export type BusyProps = { readonly busy: boolean };

/** A point, or a size, along x, y and z. */
export type Triple = readonly [number, number, number];

/** The shapes small things are made of, each one unit across, so a morsel's size scales it. */
const shapes = {
  box: <boxGeometry />,
  ball: <sphereGeometry args={[0.5, 10, 8]} />,
  can: <cylinderGeometry args={[0.5, 0.5, 1, 12]} />,
  cone: <coneGeometry args={[0.5, 1, 8]} />,
} as const;

/**
 * A bit of food, a jar or a dish, as data: its shape, how big it is each way,
 * where its middle sits and its colour. A shelf of groceries is then a list
 * to read rather than a pile of meshes. `tilt` lays it over, as a carrot lies
 * on its side or a plate stands in a rack.
 */
export type Morsel = {
  readonly shape: keyof typeof shapes;
  readonly size: Triple;
  readonly at: Triple;
  readonly colour: string;
  readonly tilt?: Triple;
};

/** Upright. */
const noTilt: Triple = [0, 0, 0];

/** Draws a list of morsels, each painted so a ghost of the piece ghosts them too. */
export const Morsels = ({ morsels }: { readonly morsels: readonly Morsel[] }) => {
  return (
    <>
      {morsels.map(
        (
          { shape, size: [wide, tall, deep], at: [x, y, z], colour, tilt: [a, b, c] = noTilt },
          index,
        ) => (
          <mesh key={index} position={[x, y, z]} rotation={[a, b, c]} scale={[wide, tall, deep]}>
            {shapes[shape]}
            <Paint color={colour} />
          </mesh>
        ),
      )}
    </>
  );
};
