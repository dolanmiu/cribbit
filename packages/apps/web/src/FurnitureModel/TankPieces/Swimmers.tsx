import { useFrame } from "@react-three/fiber";
import { useContext, useRef } from "react";
import { type Group, Vector3 } from "three";

import { HeldStill } from "../heldStill";
import { Paint } from "../Paint";
import { furnitureColours as colours } from "../palette";
import type { CaseSize } from "./Glass";
import { swimPace, type TankLook } from "./tankLook";

/** One fish: its colour and size, how high in the water it likes to swim (0 to 1), and how fast. */
export type FishSpec = {
  readonly colour: string;
  readonly size: number;
  readonly lane: number;
  readonly speed: number;
};

type SwimmersProps = {
  /** The water they swim in, from its floor up. */
  readonly room: CaseSize;
  readonly fish: readonly FishSpec[];
  /** Whether a critter is watching, when the fish come to the front glass to see it. */
  readonly busy: boolean;
  readonly look: TankLook;
};

/** A fish's body, tail and eyes, nose along +x, `size` its body's height. */
const Fish = ({ colour, size }: Pick<FishSpec, "colour" | "size">) => {
  return (
    <>
      <mesh castShadow scale={[1.7, 1, 0.65]}>
        <sphereGeometry args={[size / 2, 12, 8]} />
        <Paint color={colour} />
      </mesh>
      <mesh position={[-size * 0.95, 0, 0]} rotation-z={-Math.PI / 2} scale={[1, 1, 0.3]}>
        <coneGeometry args={[size * 0.45, size * 0.6, 8]} />
        <Paint color={colours.fin} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[size * 0.55, size * 0.1, side * size * 0.22]}>
          <sphereGeometry args={[size * 0.09, 6, 4]} />
          <Paint color={colours.darkSteel} />
        </mesh>
      ))}
    </>
  );
};

/** Where a fish is headed this moment, in the water from its floor up. */
const swimTarget = (
  { width, height, depth }: CaseSize,
  { lane, speed }: FishSpec,
  index: number,
  seconds: number,
  { busy, look }: Pick<SwimmersProps, "busy" | "look">,
  into: Vector3,
): Vector3 => {
  const sway = seconds * swimPace[look.tend] * speed + index * 1.7;
  const across = Math.sin(sway * 0.45) * width * 0.38;
  const along = Math.sin(sway * 0.31 + index) * depth * 0.28;
  const up = height * (lane + 0.06 * Math.sin(sway * 0.9));

  // Just fed, they crowd up to the flakes; hungry, they wait at the surface; watched, they come to the glass.
  if (look.tended) {
    return into.set(across * 0.35, height * 0.78, along * 0.5);
  }

  if (look.tend === "neglected") {
    return into.set(across * 0.8, height * 0.88, along);
  }

  return busy ? into.set(across * 0.6, up, depth * 0.33) : into.set(across, up, along);
};

/**
 * The fish in a tank, swimming back and forth at their own heights and
 * speeds, each turning to face the way it goes with its tail wagging. Fed,
 * they're brisk; going hungry, they slow and hang at the surface; just fed,
 * they crowd up to the flakes; and while a critter watches they come to
 * the front glass. Held where they are for anyone asking for less motion.
 */
export const Swimmers = ({ room, fish, busy, look }: SwimmersProps) => {
  const shoal = useRef<Group>(null);
  const still = useContext(HeldStill);
  const target = useRef(new Vector3());

  useFrame(({ clock }, delta) => {
    const seconds = still ? 4 : clock.elapsedTime;
    const follow = still ? 1 : 1 - Math.exp(-delta * 2.5);

    shoal.current?.children.forEach((swimmer, index) => {
      const was = { x: swimmer.position.x, z: swimmer.position.z };

      swimTarget(room, fish[index], index, seconds, { busy, look }, target.current);
      swimmer.position.lerp(target.current, follow);

      const moved = { x: swimmer.position.x - was.x, z: swimmer.position.z - was.z };

      if (Math.hypot(moved.x, moved.z) > 1e-4) {
        swimmer.rotation.y = Math.atan2(-moved.z, moved.x);
      }

      const tail = swimmer.children[1];

      if (tail !== undefined) {
        tail.rotation.y = still ? 0 : 0.45 * Math.sin(seconds * 9 * swimPace[look.tend] + index);
      }
    });
  });

  return (
    <group name="fish" ref={shoal}>
      {fish.map((one, index) => (
        <group key={index} position={[0, room.height * one.lane, 0]}>
          <Fish colour={one.colour} size={one.size} />
        </group>
      ))}
    </group>
  );
};

/** How long a flake takes to sink, in seconds. */
const sinkFor = 4;

/** Food flakes drifting down from the surface, just after the fish are fed. */
export const Flakes = ({ room }: { readonly room: CaseSize }) => {
  const flakes = useRef<Group>(null);
  const still = useContext(HeldStill);
  const count = 9;

  useFrame(({ clock }) => {
    flakes.current?.children.forEach((flake, index) => {
      const into = ((still ? 0.3 : clock.elapsedTime / sinkFor) + index / count) % 1;

      flake.position.y = room.height * (0.95 - into * 0.55);
      flake.rotation.z = still ? 0 : clock.elapsedTime * 2 + index;
    });
  });

  return (
    <group name="flakes" ref={flakes}>
      {Array.from({ length: count }, (_, index) => (
        <mesh
          key={index}
          position={[
            Math.sin(index * 2.4) * room.width * 0.18,
            room.height * 0.9,
            Math.cos(index * 1.7) * room.depth * 0.2,
          ]}
        >
          <boxGeometry args={[0.018, 0.018, 0.004]} />
          <Paint color={colours.ember} />
        </mesh>
      ))}
    </group>
  );
};

/** How long a bubble takes to rise to the surface, in seconds. */
const riseFor = 2.6;

/** A stream of bubbles rising from an air stone on the tank's floor, at `x` across and `z` along. */
export const Bubbles = ({
  room,
  x,
  z,
}: {
  readonly room: CaseSize;
  readonly x: number;
  readonly z: number;
}) => {
  const bubbles = useRef<Group>(null);
  const still = useContext(HeldStill);
  const count = 6;

  useFrame(({ clock }) => {
    bubbles.current?.children.forEach((bubble, index) => {
      const into = ((still ? 0.5 : clock.elapsedTime / riseFor) + index / count) % 1;

      bubble.position.set(Math.sin(into * 9 + index) * 0.012, room.height * (0.05 + into * 0.9), 0);
    });
  });

  return (
    <group name="bubbles" position={[x, 0, z]}>
      <mesh position={[0, 0.015, 0]}>
        <cylinderGeometry args={[0.025, 0.03, 0.03, 10]} />
        <Paint color={colours.darkStone} />
      </mesh>
      <group ref={bubbles}>
        {Array.from({ length: count }, (_, index) => (
          <mesh key={index}>
            <sphereGeometry args={[0.012 + (index % 2) * 0.006, 8, 6]} />
            <Paint color={colours.foam} see={0.7} />
          </mesh>
        ))}
      </group>
    </group>
  );
};
