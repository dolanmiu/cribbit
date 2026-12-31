import { furnitureSpecs } from "@punktown/crib";

import { type BusyProps, type Morsel, Morsels } from "../Morsels";
import { Paint } from "../Paint";
import { furnitureColours as colours } from "../palette";

/** How high a bath's rim stands, and the water in it, which hides a critter sat in it to its middle. */
const rim = 0.46;
export const waterLine = 0.38;

/** How thick a bath's sides are. */
const side = 0.06;

/** How far the water in a bath reaches from its middle, each way, inside its sides. */
const inner = {
  x: furnitureSpecs.bathtub.width / 2 - side,
  z: furnitureSpecs.bathtub.depth / 2 - side,
};

/**
 * Bubbles on a bath's water, each at a share of the way to its sides, `size`
 * across and `flat` as tall as that.
 */
const onWater = (
  spots: readonly (readonly [number, number, number])[],
  flat: number,
): readonly Morsel[] =>
  spots.map(([x, z, size]) => ({
    shape: "ball",
    size: [size, size * flat, size],
    at: [x * inner.x, waterLine + 0.02, z * inner.z],
    colour: colours.foam,
  }));

/** The few bubbles always on a bath's water, and the heap of foam on it while someone soaks. */
const bathBubbles = onWater(
  [
    [-0.6, 0.4, 0.09],
    [-0.35, -0.5, 0.08],
    [0.55, 0.35, 0.08],
  ],
  0.8,
);

const foam = onWater(
  [
    [-0.85, -0.45, 0.18],
    [-0.7, 0.55, 0.16],
    [-0.35, -0.75, 0.15],
    [0, -0.85, 0.13],
    [0.3, 0.8, 0.16],
    [0.55, -0.6, 0.18],
    [0.85, 0.3, 0.15],
    [0.65, 0, 0.12],
    [-0.8, 0.05, 0.13],
    [-0.4, 0.8, 0.12],
  ],
  0.65,
);

/** A rubber duck, bobbing on the foam while someone soaks. */
const duck: readonly Morsel[] = [
  { shape: "ball", size: [0.09, 0.07, 0.11], at: [0, 0.03, 0], colour: colours.butter },
  { shape: "ball", size: [0.06, 0.06, 0.06], at: [0, 0.08, 0.03], colour: colours.butter },
  {
    shape: "cone",
    size: [0.025, 0.035, 0.025],
    at: [0, 0.075, 0.07],
    colour: colours.ember,
    tilt: [Math.PI / 2, 0, 0],
  },
];

/**
 * A deep porcelain slipper bath on brass feet, hollow, so a critter sat in it
 * sinks to its middle in the water, with taps at its foot and its head end
 * raised to lean back on. While someone soaks, foam heaps up on the water
 * and a rubber duck bobs about.
 */
export const Bathtub = ({ busy }: BusyProps) => {
  const { width, depth } = furnitureSpecs.bathtub;
  const height = rim - 0.05;

  return (
    <group name="bathtub">
      <mesh castShadow position={[0, 0.08, 0]} receiveShadow>
        <boxGeometry args={[width - 0.04, 0.06, depth - 0.04]} />
        <Paint color={colours.porcelain} />
      </mesh>
      {[-1, 1].map((end) => (
        <mesh
          castShadow
          key={`long${end}`}
          position={[0, 0.05 + height / 2, end * (depth / 2 - side / 2)]}
          receiveShadow
        >
          <boxGeometry args={[width, height, side]} />
          <Paint color={colours.porcelain} />
        </mesh>
      ))}
      {[-1, 1].map((end) => {
        // The head end stands taller, to lean back on.
        const tall = end < 0 ? height + 0.1 : height;

        return (
          <mesh
            castShadow
            key={`end${end}`}
            position={[end * (width / 2 - side / 2), 0.05 + tall / 2, 0]}
            receiveShadow
          >
            <boxGeometry args={[side, tall, depth - side]} />
            <Paint color={colours.porcelain} />
          </mesh>
        );
      })}
      <mesh position={[0, waterLine, 0]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[width - 2 * side, depth - 2 * side]} />
        <Paint color={busy ? colours.frost : colours.water} />
      </mesh>
      <Morsels morsels={bathBubbles} />
      <group position={[width / 2 - side / 2, rim, 0]}>
        {[-0.09, 0.09].map((z) => (
          <mesh key={z} position={[0, 0.05, z]}>
            <cylinderGeometry args={[0.02, 0.025, 0.1, 8]} />
            <Paint color={colours.brass} />
          </mesh>
        ))}
        <mesh position={[-0.05, 0.1, 0]} rotation-z={Math.PI / 2}>
          <cylinderGeometry args={[0.02, 0.02, 0.12, 8]} />
          <Paint color={colours.brass} />
        </mesh>
      </group>
      {[-1, 1].flatMap((x) =>
        [-1, 1].map((z) => (
          <mesh
            key={`${x}${z}`}
            position={[(x * (width - 0.16)) / 2, 0.03, (z * (depth - 0.14)) / 2]}
          >
            <sphereGeometry args={[0.045, 8, 6]} />
            <Paint color={colours.brass} />
          </mesh>
        )),
      )}
      {busy && (
        <group name="foam">
          <Morsels morsels={foam} />
          <group position={[0.7 * inner.x, waterLine, -0.45 * inner.z]} rotation-y={-0.6}>
            <Morsels morsels={duck} />
          </group>
        </group>
      )}
    </group>
  );
};

/** How tall a shower's tiled walls stand, and how high its head hangs. */
const wallHeight = 1.65;
const headHeight = 1.48;

/** How far forward of its back wall a shower's head reaches. */
const headReach = 0.4;

/** The lines of grout across a tiled wall, as heights and as distances along it. */
const groutRows = [0.33, 0.66, 0.99, 1.32];
const groutColumns = [-0.26, 0.26];

/** A tiled wall `long` across, with grout lines on its inner face, the one facing its own +z. */
const TiledWall = ({ long }: { readonly long: number }) => {
  return (
    <group>
      <mesh castShadow position={[0, wallHeight / 2, 0]} receiveShadow>
        <boxGeometry args={[long, wallHeight, 0.04]} />
        <Paint color={colours.tile} />
      </mesh>
      {groutRows.map((y) => (
        <mesh key={`row${y}`} position={[0, y, 0.021]}>
          <boxGeometry args={[long, 0.012, 0.004]} />
          <Paint color={colours.grout} />
        </mesh>
      ))}
      {groutColumns.map((x) => (
        <mesh key={`column${x}`} position={[x, wallHeight / 2, 0.021]}>
          <boxGeometry args={[0.012, wallHeight, 0.004]} />
          <Paint color={colours.grout} />
        </mesh>
      ))}
    </group>
  );
};

/** A shelf on the shower's side wall, with a bar of soap and a bottle of bubble bath. */
const showerShelf: readonly Morsel[] = [
  { shape: "box", size: [0.1, 0.02, 0.22], at: [0, 0, 0], colour: colours.steel },
  { shape: "ball", size: [0.07, 0.035, 0.05], at: [0, 0.027, 0.05], colour: colours.pink },
  { shape: "can", size: [0.05, 0.13, 0.05], at: [0, 0.075, -0.05], colour: colours.lilac },
  { shape: "can", size: [0.025, 0.03, 0.025], at: [0, 0.155, -0.05], colour: colours.paper },
];

/**
 * A corner shower: a porcelain tray, two tiled walls behind and to the left,
 * a glass screen on the right that a critter inside shows through, and a
 * round head over the middle on an arm from the back wall. While someone
 * showers the water runs, a cone of it from the head to the tray, and the
 * glass mists over.
 */
export const Shower = ({ busy }: BusyProps) => {
  const { width, depth } = furnitureSpecs.shower;
  const back = -depth / 2 + 0.02;

  return (
    <group name="shower">
      <mesh position={[0, 0.025, 0]} receiveShadow>
        <boxGeometry args={[width, 0.05, depth]} />
        <Paint color={colours.porcelain} />
      </mesh>
      <mesh position={[0, 0.052, 0.05]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[0.04, 12]} />
        <Paint color={colours.darkSteel} />
      </mesh>
      <group position={[0, 0, back]}>
        <TiledWall long={width} />
      </group>
      <group position={[-width / 2 + 0.02, 0, 0.02]} rotation-y={Math.PI / 2}>
        <TiledWall long={depth - 0.04} />
      </group>
      <group position={[-width / 2 + 0.1, 0.95, 0]}>
        <Morsels morsels={showerShelf} />
      </group>
      <mesh
        name={busy ? "steamed glass" : "glass"}
        position={[width / 2 - 0.015, wallHeight / 2, 0.02]}
      >
        <boxGeometry args={[0.02, wallHeight - 0.1, depth - 0.04]} />
        <Paint color={busy ? colours.foam : colours.frost} see={busy ? 0.55 : 0.25} />
      </mesh>
      <mesh position={[width / 2 - 0.015, wallHeight - 0.04, 0.02]}>
        <boxGeometry args={[0.03, 0.03, depth - 0.04]} />
        <Paint color={colours.steel} />
      </mesh>
      <group position={[0, 0, back + 0.03]}>
        <mesh position={[0, headHeight - 0.2, 0]}>
          <cylinderGeometry args={[0.014, 0.014, 0.42, 8]} />
          <Paint color={colours.steel} />
        </mesh>
        <mesh position={[0, headHeight + 0.05, (headReach - 0.03) / 2]} rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[0.014, 0.014, headReach - 0.03, 8]} />
          <Paint color={colours.steel} />
        </mesh>
        <mesh position={[0, 0.95, 0.02]} rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[0.05, 0.05, 0.03, 12]} />
          <Paint color={colours.steel} />
        </mesh>
        <mesh position={[0, headHeight + 0.02, headReach - 0.03]}>
          <cylinderGeometry args={[0.09, 0.06, 0.035, 14]} />
          <Paint color={colours.steel} />
        </mesh>
      </group>
      {busy && (
        <mesh name="water running" position={[0, (headHeight + 0.05) / 2, back + headReach]}>
          <cylinderGeometry args={[0.07, 0.22, headHeight - 0.05, 14, 1, true]} />
          <Paint color={colours.water} see={0.22} />
        </mesh>
      )}
    </group>
  );
};

/**
 * Where a shower's head hangs from where a critter stands in it: how high,
 * and how far behind it, for the spray to fall from.
 */
export const showerHead = {
  height: headHeight,
  behind: furnitureSpecs.shower.seats[0].z - (-furnitureSpecs.shower.depth / 2 + 0.02 + headReach),
} as const;
