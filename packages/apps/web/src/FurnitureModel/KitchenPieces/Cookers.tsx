import { furnitureSpecs } from "@punktown/crib";

import { type BusyProps, type Morsel, Morsels } from "../Morsels";
import { Paint } from "../Paint";
import { furnitureColours as colours } from "../palette";
import { Cupboard, worktop } from "./KitchenParts";

/** How high a cooker's knobs sit: on the band between its doors and its top. */
const knobHeight = 0.48;

/** A cream knob on a cooker's front, `x` across, its pointer up. */
const Knob = ({ x, front }: { readonly x: number; readonly front: number }) => {
  return (
    <group position={[x, knobHeight, front]}>
      <mesh position={[0, 0, 0.0125]} rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[0.025, 0.025, 0.025, 10]} />
        <Paint color={colours.paper} />
      </mesh>
      <mesh position={[0, 0.006, 0.027]}>
        <boxGeometry args={[0.008, 0.018, 0.006]} />
        <Paint color={colours.darkSteel} />
      </mesh>
    </group>
  );
};

/** Where the stove's four burners sit on its hob, across and back. */
const burners = [
  [-0.15, -0.13],
  [0.15, -0.13],
  [-0.15, 0.11],
  [0.15, 0.11],
] as const;

/** The burner the pan stands on: front right, so its handle points out towards the camera. */
const [panX, panZ] = burners[3];

/** The puffs of steam over the pan, smaller as they rise. */
const steamPuffs: readonly Morsel[] = (
  [
    [0, 0.12, 0.09],
    [-0.03, 0.2, 0.072],
    [0.02, 0.28, 0.056],
  ] as const
).map(([across, rise, size]): Morsel => ({
  shape: "ball",
  size: [size, size, size],
  at: [panX + across, worktop + rise, panZ - across],
  colour: "#ffffff",
}));

/**
 * A sage cupboard with a cream hob on top: four burners, a knob for each on
 * the front, and a frying pan with an egg in it on the front right. While
 * someone cooks, the burners glow and steam rises off the pan.
 */
export const Stove = ({ busy }: BusyProps) => {
  const { width, depth } = furnitureSpecs.stove;
  const front = depth / 2 - 0.04;

  return (
    <group name="stove">
      <Cupboard depth={depth} doors={2} top={colours.enamel} width={width} />
      <mesh castShadow position={[0, worktop + 0.06, -depth / 2 + 0.015]}>
        <boxGeometry args={[width, 0.12, 0.03]} />
        <Paint color={colours.enamel} />
      </mesh>
      {[-0.21, -0.07, 0.07, 0.21].map((x) => (
        <Knob front={front} key={x} x={x} />
      ))}
      {burners.map(([x, z]) => (
        <group key={`${x}${z}`} name={busy ? "burner lit" : "burner"} position={[x, worktop, z]}>
          <mesh position={[0, 0.0075, 0]}>
            <cylinderGeometry args={[0.075, 0.075, 0.015, 14]} />
            <Paint color={colours.darkSteel} />
          </mesh>
          <mesh position={[0, 0.02, 0]}>
            <cylinderGeometry args={[0.045, 0.045, 0.012, 12]} />
            <Paint
              color={busy ? colours.ember : colours.steel}
              glow={busy ? colours.emberGlow : null}
            />
          </mesh>
        </group>
      ))}
      <group position={[panX, worktop + 0.015, panZ]}>
        <mesh castShadow position={[0, 0.025, 0]}>
          <cylinderGeometry args={[0.1, 0.085, 0.05, 16]} />
          <Paint color={colours.terracotta} />
        </mesh>
        <mesh position={[0, 0.051, 0]}>
          <cylinderGeometry args={[0.088, 0.088, 0.004, 16]} />
          <Paint color={colours.darkSteel} />
        </mesh>
        <mesh position={[0, 0.056, 0]} scale={[1, 1, 0.8]}>
          <cylinderGeometry args={[0.05, 0.05, 0.008, 12]} />
          <Paint color={colours.paper} />
        </mesh>
        <mesh position={[0, 0.062, 0]} scale={[1, 0.55, 1]}>
          <sphereGeometry args={[0.018, 8, 6]} />
          <Paint color={colours.butter} />
        </mesh>
        <group rotation-y={-Math.PI / 4}>
          <mesh castShadow position={[0.155, 0.04, 0]}>
            <boxGeometry args={[0.11, 0.02, 0.03]} />
            <Paint color={colours.darkWood} />
          </mesh>
        </group>
      </group>
      {busy && (
        <group name="steam">
          <Morsels morsels={steamPuffs} />
        </group>
      )}
    </group>
  );
};

/**
 * A cream oven at worktop height under a stone top: a door with a window and
 * a steel handle, two knobs and a little clock over it. While something
 * bakes, the window glows warm with a loaf rising on the rack.
 */
export const Oven = ({ busy }: BusyProps) => {
  const { width, depth } = furnitureSpecs.oven;
  const front = depth / 2 - 0.04;

  return (
    <group name="oven">
      <Cupboard body={colours.enamel} depth={depth} doors={0} width={width} />
      <mesh position={[0, 0.25, front + 0.015]}>
        <boxGeometry args={[width - 0.08, 0.36, 0.03]} />
        <Paint color={colours.paper} />
      </mesh>
      <mesh name={busy ? "oven window lit" : "oven window"} position={[0, 0.23, front + 0.035]}>
        <boxGeometry args={[width - 0.24, 0.18, 0.01]} />
        <Paint
          color={busy ? colours.butter : colours.darkSteel}
          glow={busy ? colours.ember : null}
        />
      </mesh>
      {busy && (
        <group name="loaf">
          <mesh position={[0, 0.17, front + 0.042]}>
            <boxGeometry args={[width - 0.26, 0.008, 0.004]} />
            <Paint color={colours.steel} />
          </mesh>
          <mesh position={[0, 0.205, front + 0.042]} scale={[1, 0.42, 0.05]}>
            <sphereGeometry args={[0.09, 12, 8]} />
            <Paint color={colours.darkWood} />
          </mesh>
        </group>
      )}
      <mesh position={[0, 0.39, front + 0.065]}>
        <boxGeometry args={[width - 0.2, 0.025, 0.025]} />
        <Paint color={colours.steel} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * (width / 2 - 0.12), 0.39, front + 0.045]}>
          <boxGeometry args={[0.02, 0.02, 0.035]} />
          <Paint color={colours.steel} />
        </mesh>
      ))}
      {[-0.2, 0.2].map((x) => (
        <Knob front={front} key={x} x={x} />
      ))}
      <mesh position={[0, knobHeight, front + 0.005]}>
        <boxGeometry args={[0.12, 0.045, 0.01]} />
        <Paint color={colours.glass} />
      </mesh>
    </group>
  );
};

/** The microwave's buttons, under its dial: where each sits across, and its colour. */
const buttons = [
  [0.145, colours.pink],
  [0.175, colours.butter],
] as const;

/**
 * A cream microwave on a small sage cupboard: a window in its door, a handle,
 * and a dial, a display and two buttons beside. While something warms up,
 * the window glows.
 */
export const Microwave = ({ busy }: BusyProps) => {
  const { width, depth } = furnitureSpecs.microwave;
  const face = 0.12;

  return (
    <group name="microwave">
      <Cupboard depth={depth} doors={1} drawers width={width} />
      <group position={[0, worktop, 0]}>
        <mesh castShadow position={[0, 0.12, -0.04]} receiveShadow>
          <boxGeometry args={[0.44, 0.24, 0.32]} />
          <Paint color={colours.enamel} />
        </mesh>
        <mesh position={[-0.055, 0.12, face + 0.005]}>
          <boxGeometry args={[0.31, 0.21, 0.01]} />
          <Paint color={colours.paper} />
        </mesh>
        <mesh
          name={busy ? "microwave window lit" : "microwave window"}
          position={[-0.065, 0.12, face + 0.012]}
        >
          <boxGeometry args={[0.25, 0.15, 0.01]} />
          <Paint
            color={busy ? colours.lamp : colours.darkSteel}
            glow={busy ? colours.lampGlow : null}
          />
        </mesh>
        <mesh position={[0.09, 0.12, face + 0.02]}>
          <boxGeometry args={[0.02, 0.15, 0.02]} />
          <Paint color={colours.steel} />
        </mesh>
        <mesh position={[0.16, 0.19, face + 0.005]}>
          <boxGeometry args={[0.07, 0.03, 0.01]} />
          <Paint color={colours.sage} />
        </mesh>
        <mesh position={[0.16, 0.115, face + 0.01]} rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[0.025, 0.025, 0.02, 10]} />
          <Paint color={colours.paper} />
        </mesh>
        {buttons.map(([x, colour]) => (
          <mesh key={x} position={[x, 0.05, face + 0.004]}>
            <boxGeometry args={[0.022, 0.018, 0.008]} />
            <Paint color={colour} />
          </mesh>
        ))}
      </group>
    </group>
  );
};
