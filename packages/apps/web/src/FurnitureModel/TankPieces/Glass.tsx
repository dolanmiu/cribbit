import { useFrame } from "@react-three/fiber";
import { useContext, useRef } from "react";
import type { Group } from "three";

import type { TankBand } from "@punktown/crib";

import { HeldStill } from "../heldStill";
import { Paint } from "../Paint";
import { furnitureColours as colours } from "../palette";
import { smudgesAt } from "./tankLook";

/** A tank's glass case, inside: how wide, tall and deep its water or soil can be. */
export type CaseSize = { readonly width: number; readonly height: number; readonly depth: number };

/** A spread of points across a face that looks scattered but is the same every time it's drawn. */
const scattered = (count: number, seed: number): readonly (readonly [number, number])[] => {
  return Array.from({ length: count }, (_, index) => {
    const along = Math.sin((index + 1) * 12.9898 + seed * 78.233) * 43758.5453;
    const up = Math.sin((index + 1) * 39.3468 + seed * 11.135) * 24634.6345;

    return [(along - Math.floor(along)) * 2 - 1, (up - Math.floor(up)) * 2 - 1];
  });
};

/**
 * What a tank stands on, `height` tall: a cabinet with two doors under a
 * long tank, or a little round-legged table under a bowl or a jar.
 */
export const TankStand = ({
  width,
  depth,
  height,
  look,
}: CaseSize & { readonly look: "cabinet" | "table" }) => {
  if (look === "table") {
    return (
      <group name="stand">
        <mesh castShadow position={[0, height - 0.02, 0]} receiveShadow>
          <cylinderGeometry
            args={[Math.min(width, depth) / 2, Math.min(width, depth) / 2, 0.04, 20]}
          />
          <Paint color={colours.wood} />
        </mesh>
        {[0, 1, 2].map((leg) => {
          const angle = (leg / 3) * Math.PI * 2 + Math.PI / 6;
          const reach = Math.min(width, depth) * 0.32;

          return (
            <mesh
              castShadow
              key={leg}
              position={[Math.sin(angle) * reach, (height - 0.04) / 2, Math.cos(angle) * reach]}
            >
              <cylinderGeometry args={[0.025, 0.02, height - 0.04, 8]} />
              <Paint color={colours.darkWood} />
            </mesh>
          );
        })}
      </group>
    );
  }

  return (
    <group name="stand">
      <mesh castShadow position={[0, height / 2, 0]} receiveShadow>
        <boxGeometry args={[width, height, depth]} />
        <Paint color={colours.wood} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * width * 0.24, height / 2, depth / 2 + 0.005]}>
          <boxGeometry args={[width * 0.42, height * 0.72, 0.01]} />
          <Paint color={colours.darkWood} />
        </mesh>
      ))}
    </group>
  );
};

/**
 * Four walls of glass around `size`, on a dark base and open at the top
 * inside a dark frame, so the meadow's camera looks down into it; smudged
 * at the front as it goes without a wipe, `clean` saying how far.
 * Whatever's inside is drawn first, so it shows through.
 */
export const GlassCase = ({
  size,
  clean,
}: {
  readonly size: CaseSize;
  readonly clean: TankBand;
}) => {
  const { width, height, depth } = size;
  const rim = 0.03;
  const walls = [
    { at: [0, depth / 2 + 0.01], turn: 0, across: width + 0.02 },
    { at: [0, -depth / 2 - 0.01], turn: 0, across: width + 0.02 },
    { at: [width / 2 + 0.01, 0], turn: Math.PI / 2, across: depth + 0.02 },
    { at: [-width / 2 - 0.01, 0], turn: Math.PI / 2, across: depth + 0.02 },
  ] as const;

  return (
    <group name="glass">
      {walls.map(({ at: [x, z], turn, across }) => (
        <mesh key={`${x} ${z}`} position={[x, height / 2, z]} rotation-y={turn}>
          <planeGeometry args={[across, height]} />
          <Paint color={colours.glass} see={0.2} />
        </mesh>
      ))}
      {[-1, 1].flatMap((side) =>
        [-1, 1].map((end) => (
          <mesh
            castShadow
            key={`post ${side} ${end}`}
            position={[(side * (width + 0.02)) / 2, height / 2, (end * (depth + 0.02)) / 2]}
          >
            <boxGeometry args={[rim, height, rim]} />
            <Paint color={colours.darkSteel} />
          </mesh>
        )),
      )}
      <mesh castShadow position={[0, rim / 2, 0]}>
        <boxGeometry args={[width + 0.05, rim, depth + 0.05]} />
        <Paint color={colours.darkSteel} />
      </mesh>
      {walls.map(({ at: [x, z], turn, across }) => (
        <mesh
          castShadow
          key={`rim ${x} ${z}`}
          position={[x, height - rim / 2, z]}
          rotation-y={turn}
        >
          <boxGeometry args={[across + 0.03, rim, rim]} />
          <Paint color={colours.darkSteel} />
        </mesh>
      ))}
      <Smudges clean={clean} size={size} />
    </group>
  );
};

/** Greasy marks on the front of the glass, more the longer it goes without a wipe. */
export const Smudges = ({ size, clean }: { readonly size: CaseSize; readonly clean: TankBand }) => {
  const { width, height, depth } = size;

  return (
    <group name="smudges" position={[0, height / 2, depth / 2 + 0.012]}>
      {scattered(smudgesAt[clean], 1).map(([across, up], index) => (
        <mesh key={index} position={[across * width * 0.4, up * height * 0.35, 0]}>
          <circleGeometry args={[0.035 + (index % 3) * 0.015, 14]} />
          <Paint color="#a8977a" see={0.32} />
        </mesh>
      ))}
    </group>
  );
};

/** How long a droplet takes to run down the glass after misting, in seconds. */
const runFor = 6;

/**
 * Droplets running down the inside of the front glass, just after a
 * terrarium is misted; held where they are for anyone asking for less motion.
 */
export const Droplets = ({ size }: { readonly size: CaseSize }) => {
  const { width, height, depth } = size;
  const drops = useRef<Group>(null);
  const still = useContext(HeldStill);
  const spots = scattered(12, 4);

  useFrame(({ clock }) => {
    drops.current?.children.forEach((drop, index) => {
      const start = (spots[index][1] + 1) / 2;
      const into = ((((still ? 0 : clock.elapsedTime / runFor) + start) % 1) + 1) % 1;

      drop.position.y = (0.9 - into * 0.7) * height;
    });
  });

  return (
    <group name="droplets" position={[0, 0, depth / 2 - 0.01]} ref={drops}>
      {spots.map(([across], index) => (
        <mesh key={index} position={[across * width * 0.42, height / 2, 0]} scale={[1, 1.4, 0.6]}>
          <sphereGeometry args={[0.012, 8, 6]} />
          <Paint color="#eaf8fb" see={0.75} />
        </mesh>
      ))}
    </group>
  );
};

/** A tank's floor of gravel or sand, `room` wide and deep. */
export const Floor = ({ room, colour }: { readonly room: CaseSize; readonly colour: string }) => {
  return (
    <mesh position={[0, 0.02, 0]}>
      <boxGeometry args={[room.width - 0.01, 0.04, room.depth - 0.01]} />
      <Paint color={colour} />
    </mesh>
  );
};

/**
 * A lamp hood along the back of a tank's open top, lit underneath, which
 * leaves the rest open for the meadow's camera to look in.
 */
export const Hood = ({ room }: { readonly room: CaseSize }) => {
  return (
    <group position={[0, room.height + 0.025, -room.depth / 2 + 0.06]}>
      <mesh castShadow>
        <boxGeometry args={[room.width * 0.92, 0.05, 0.13]} />
        <Paint color={colours.darkSteel} />
      </mesh>
      <mesh position={[0, -0.03, 0.01]}>
        <boxGeometry args={[room.width * 0.8, 0.01, 0.06]} />
        <Paint color={colours.lamp} glow={colours.lampGlow} />
      </mesh>
    </group>
  );
};
