import { useFrame } from "@react-three/fiber";
import { useContext, useMemo, useRef } from "react";
import { Color, type Group, type Mesh, type MeshBasicMaterial } from "three";

import { furnitureSpecs } from "@punktown/crib";

import { HeldStill } from "../heldStill";
import type { BusyProps } from "../Morsels";
import { Paint } from "../Paint";
import { furnitureColours as colours } from "../palette";

/** The cabinet the television stands on, and the screen on top of it. */
const cabinetHeight = 0.36;
const screen = { width: 0.92, height: 0.54, lift: cabinetHeight + 0.36 } as const;

/** The cartoon's sky through its day: morning, noon, sunset and dusk. */
const skies = ["#9fd3e6", "#c4e7f0", "#f4b9a7", "#c7b3e0"] as const;

/** How many seconds the cartoon's day takes, and the moment a still one holds. */
const dayLength = 16;
const stillMoment = 3;

const { width, height } = screen;

/**
 * A little cartoon on the screen: a sun bouncing over green hills, a cloud
 * drifting by, under a sky that turns from morning to dusk and round again.
 */
const Cartoon = () => {
  const sky = useRef<MeshBasicMaterial>(null);
  const sun = useRef<Mesh>(null);
  const cloud = useRef<Group>(null);
  const still = useContext(HeldStill);
  const skyColours = useMemo(() => skies.map((hex) => new Color(hex)), []);

  useFrame(({ clock }) => {
    const seconds = still ? stillMoment : clock.elapsedTime;
    const through = ((seconds % dayLength) / dayLength) * skyColours.length;
    const from = Math.floor(through);

    sky.current?.color.lerpColors(
      skyColours[from],
      skyColours[(from + 1) % skyColours.length],
      through - from,
    );
    sun.current?.position.set(
      ((((seconds * 0.15) % 1) + 1) % 1) * width * 0.8 - width * 0.4,
      Math.abs(Math.sin(seconds * 2.6)) * height * 0.32 - height * 0.08,
      0.003,
    );
    cloud.current?.position.set(
      width * 0.45 - ((seconds * 0.05) % 1) * width * 0.9,
      height * 0.3,
      0.004,
    );
  });

  return (
    <group name="cartoon">
      <mesh>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial color={skies[0]} ref={sky} />
      </mesh>
      <mesh position={[0, 0.03, 0.003]} ref={sun}>
        <circleGeometry args={[0.06, 16]} />
        <meshBasicMaterial color={colours.butter} />
      </mesh>
      <group ref={cloud}>
        {[-0.04, 0, 0.045].map((x) => (
          <mesh key={x} position={[x, Math.abs(x) * -0.4, 0]}>
            <circleGeometry args={[0.035 + (x === 0 ? 0.01 : 0), 12]} />
            <meshBasicMaterial color={colours.paper} />
          </mesh>
        ))}
      </group>
      {[
        [-0.22, 0.26],
        [0.18, 0.32],
      ].map(([x, radius]) => (
        <mesh key={x} position={[x, -height / 2, 0.005]}>
          <circleGeometry args={[radius, 20, 0, Math.PI]} />
          <meshBasicMaterial color={x < 0 ? colours.sage : colours.cushion} />
        </mesh>
      ))}
    </group>
  );
};

/**
 * A television on a low wooden cabinet, its screen dark until a critter sits
 * down to watch, when a cartoon comes on.
 */
export const Television = ({ busy }: BusyProps) => {
  const { width: across, depth } = furnitureSpecs.tv;

  return (
    <group name="television">
      <mesh castShadow position={[0, cabinetHeight / 2, 0]} receiveShadow>
        <boxGeometry args={[across, cabinetHeight, depth]} />
        <Paint color={colours.wood} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * across * 0.24, cabinetHeight / 2, depth / 2 + 0.005]}>
          <boxGeometry args={[across * 0.42, cabinetHeight * 0.7, 0.01]} />
          <Paint color={colours.darkWood} />
        </mesh>
      ))}
      <mesh position={[0, cabinetHeight + 0.03, -0.02]}>
        <boxGeometry args={[0.24, 0.06, 0.14]} />
        <Paint color={colours.darkSteel} />
      </mesh>
      <mesh castShadow position={[0, screen.lift, -0.02]}>
        <boxGeometry args={[width + 0.06, height + 0.06, 0.06]} />
        <Paint color={colours.darkSteel} />
      </mesh>
      <group position={[0, screen.lift, 0.012]}>
        {busy ? (
          <Cartoon />
        ) : (
          <mesh name="screen off">
            <planeGeometry args={[width, height]} />
            <Paint color={colours.screen} />
          </mesh>
        )}
      </group>
    </group>
  );
};
