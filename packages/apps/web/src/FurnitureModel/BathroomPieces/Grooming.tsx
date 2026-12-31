import { furnitureSpecs } from "@punktown/crib";

import { type BusyProps, type Morsel, Morsels } from "../Morsels";
import { Paint } from "../Paint";
import { furnitureColours as colours } from "../palette";

/** How high a basin's bowl stands: at the chin of a critter brushing its teeth over it. */
const bowlTop = 0.56;

/** A toothbrush standing in a cup, its handle `colour`, leaning out by `lean`. */
const toothbrush = (x: number, lean: number, colour: string): Morsel[] => [
  { shape: "box", size: [0.014, 0.16, 0.014], at: [x, 0.1, 0], colour, tilt: [0, 0, lean] },
  {
    shape: "box",
    size: [0.02, 0.03, 0.02],
    at: [x - lean * 0.17, 0.18, 0],
    colour: colours.foam,
    tilt: [0, 0, lean],
  },
];

const cup: Morsel = {
  shape: "can",
  size: [0.06, 0.08, 0.06],
  at: [0, 0.04, 0],
  colour: colours.glass,
};

/** A bar of pink soap in a dish, on the basin's other side. */
const soap: readonly Morsel[] = [
  { shape: "can", size: [0.1, 0.012, 0.07], at: [0, 0.006, 0], colour: colours.steel },
  { shape: "ball", size: [0.07, 0.03, 0.045], at: [0, 0.022, 0], colour: colours.pink },
];

/**
 * A porcelain basin on a pedestal, with a tap at its back, a round mirror in
 * a wooden frame over it, a bar of soap and a cup of toothbrushes. While
 * someone brushes their teeth one toothbrush is out of the cup and the tap
 * runs.
 */
export const Basin = ({ busy }: BusyProps) => {
  const { depth } = furnitureSpecs.basin;
  const back = -depth / 2 + 0.04;

  return (
    <group name="basin">
      <mesh castShadow position={[0, (bowlTop - 0.1) / 2, -0.03]}>
        <cylinderGeometry args={[0.06, 0.1, bowlTop - 0.1, 12]} />
        <Paint color={colours.porcelain} />
      </mesh>
      <mesh castShadow position={[0, bowlTop - 0.06, 0]} scale={[1, 1, 0.72]}>
        <cylinderGeometry args={[0.26, 0.16, 0.12, 16]} />
        <Paint color={colours.porcelain} />
      </mesh>
      <mesh position={[0, bowlTop + 0.002, 0.01]} rotation-x={-Math.PI / 2} scale={[1, 0.62, 1]}>
        <circleGeometry args={[0.2, 16]} />
        <Paint color={busy ? colours.water : colours.frost} />
      </mesh>
      <group position={[0, bowlTop, back + 0.03]}>
        <mesh position={[0, 0.06, 0]}>
          <cylinderGeometry args={[0.018, 0.022, 0.12, 8]} />
          <Paint color={colours.steel} />
        </mesh>
        <mesh position={[0, 0.11, 0.045]} rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[0.014, 0.014, 0.09, 8]} />
          <Paint color={colours.steel} />
        </mesh>
        {busy && (
          <mesh name="tap running" position={[0, 0.06, 0.09]}>
            <cylinderGeometry args={[0.008, 0.008, 0.1, 6]} />
            <Paint color={colours.water} />
          </mesh>
        )}
      </group>
      <mesh castShadow position={[0, 0.98, back - 0.02]}>
        <boxGeometry args={[0.05, 0.72, 0.03]} />
        <Paint color={colours.darkWood} />
      </mesh>
      <group position={[0, 1.08, back]}>
        <mesh rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[0.2, 0.2, 0.03, 20]} />
          <Paint color={colours.wood} />
        </mesh>
        <mesh position={[0, 0, 0.017]} rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[0.165, 0.165, 0.006, 20]} />
          <Paint color={colours.frost} />
        </mesh>
      </group>
      <group position={[0.17, bowlTop, -0.04]}>
        <Morsels
          morsels={[
            cup,
            ...toothbrush(-0.012, 0.18, colours.sage),
            ...(busy ? [] : toothbrush(0.012, -0.18, colours.pink)),
          ]}
        />
      </group>
      <group position={[-0.17, bowlTop, -0.03]}>
        <Morsels morsels={soap} />
      </group>
    </group>
  );
};

/** How high a towel rail's two rails run. */
const rails = [0.52, 0.84];

/** The towels on a rail: a pink and a butter one over the top rail, and a lilac one folded on the bottom. */
const towels: readonly Morsel[] = [
  { shape: "box", size: [0.22, 0.36, 0.05], at: [-0.13, rails[1] - 0.16, 0], colour: colours.pink },
  {
    shape: "box",
    size: [0.22, 0.3, 0.05],
    at: [0.13, rails[1] - 0.13, 0],
    colour: colours.butter,
  },
  {
    shape: "box",
    size: [0.46, 0.12, 0.06],
    at: [0, rails[0] - 0.05, 0],
    colour: colours.lilac,
  },
];

/**
 * A wooden towel rail on two feet, with fluffy towels over its rails. A
 * critter drying off takes the pink one, so while it does, the rail shows
 * the space where it was.
 */
export const TowelRail = ({ busy }: BusyProps) => {
  const { width, depth } = furnitureSpecs["towel-rail"];
  const post = width / 2 - 0.03;

  return (
    <group name="towel rail">
      {[-1, 1].map((end) => (
        <group key={end} position={[end * post, 0, 0]}>
          <mesh castShadow position={[0, 0.48, 0]}>
            <boxGeometry args={[0.04, 0.96, 0.04]} />
            <Paint color={colours.wood} />
          </mesh>
          <mesh position={[0, 0.02, 0]}>
            <boxGeometry args={[0.06, 0.04, depth]} />
            <Paint color={colours.darkWood} />
          </mesh>
        </group>
      ))}
      {rails.map((y) => (
        <mesh key={y} position={[0, y, 0]} rotation-z={Math.PI / 2}>
          <cylinderGeometry args={[0.016, 0.016, 2 * post, 8]} />
          <Paint color={colours.darkWood} />
        </mesh>
      ))}
      {(busy ? towels.slice(1) : towels).map((towel) => (
        <group key={towel.colour} name="towel">
          <Morsels morsels={[towel]} />
        </group>
      ))}
    </group>
  );
};
