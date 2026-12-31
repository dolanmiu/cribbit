import { useFrame } from "@react-three/fiber";
import { useContext, useRef } from "react";
import type { Group } from "three";

import { furnitureSpecs } from "@punktown/crib";

import { HeldStill } from "../heldStill";
import type { BusyProps } from "../Morsels";
import { Paint } from "../Paint";
import { furnitureColours as colours } from "../palette";

const { width, depth } = furnitureSpecs["pool-table"];

/**
 * How high the table's baize is, low enough for a frog to see over, so a
 * critter's cue can be held just above it.
 */
export const tableTop = 0.5;

/** How wide the table's cushioned rails are, and how big a ball. */
const rail = 0.09;
const ball = 0.035;

/** Where a ball can roll: the baize inside the rails, short of where it touches them. */
const roll = { x: width / 2 - rail - ball, z: depth / 2 - rail - ball } as const;

/** The balls, racked in a triangle at one end with the white ball at the other. */
const balls: readonly { readonly x: number; readonly z: number; readonly colour: string }[] = [
  { x: -0.42, z: 0, colour: colours.paper },
  { x: 0.3, z: 0, colour: colours.butter },
  { x: 0.36, z: -0.035, colour: colours.terracotta },
  { x: 0.36, z: 0.035, colour: colours.lilac },
  { x: 0.42, z: -0.07, colour: colours.pink },
  { x: 0.42, z: 0, colour: colours.darkSteel },
  { x: 0.42, z: 0.07, colour: colours.glass },
];

/** How long each shot takes, and how long the balls roll after it before they stop. */
const shotEvery = 4;
const rollFor = 2.4;

/** How far the balls roll on a shot, all told, and the moment a still table holds. */
const shotLength = 1.4;
const stillMoment = 1.2;

/** `value` bounced back and forth between `-half` and `half`, as a ball off the cushions. */
const bounced = (value: number, half: number): number => {
  const span = 4 * half;
  const into = (((value + half) % span) + span) % span;

  return half - Math.abs(into - 2 * half);
};

/**
 * How far the balls have rolled by `seconds`: a shot every few seconds sends
 * them off, and they slow to a stop before the next.
 */
const rolledBy = (seconds: number): number => {
  const shots = Math.floor(seconds / shotEvery);
  const into = Math.min(1, (seconds % shotEvery) / rollFor);

  return (shots + 1 - (1 - into) ** 2) * shotLength;
};

/** The balls rolling round the baize, each its own way and speed, while a game is on. */
const RollingBalls = () => {
  const group = useRef<Group>(null);
  const still = useContext(HeldStill);

  useFrame(({ clock }) => {
    const rolled = rolledBy(still ? stillMoment : clock.elapsedTime);

    group.current?.children.forEach((part, index) => {
      const heading = index * 2.4 + 0.3;
      const pace = 0.6 + (((index * 7) % 5) / 4) * 0.5;
      const { x, z } = balls[index];

      part.position.set(
        bounced(x + Math.cos(heading) * rolled * pace, roll.x),
        0,
        bounced(z + Math.sin(heading) * rolled * pace, roll.z),
      );
    });
  });

  return (
    <group name="rolling balls" position={[0, tableTop + ball, 0]} ref={group}>
      {balls.map(({ x, z, colour }) => (
        <mesh key={`${x}${z}`} position={[x, 0, z]}>
          <sphereGeometry args={[ball, 10, 8]} />
          <Paint color={colour} />
        </mesh>
      ))}
    </group>
  );
};

/**
 * A pool table of green baize on four sturdy legs, with a pocket at each
 * corner and halfway along each side. Its balls sit racked until critters
 * play, when they roll about the table shot after shot.
 */
export const PoolTable = ({ busy }: BusyProps) => {
  const pockets = [-1, 0, 1].flatMap((x) => [-1, 1].map((z) => [x, z] as const));

  return (
    <group name="pool table">
      {[-1, 1].flatMap((x) =>
        [-1, 1].map((z) => (
          <mesh
            castShadow
            key={`${x}${z}`}
            position={[x * (width / 2 - 0.12), (tableTop - 0.1) / 2, z * (depth / 2 - 0.12)]}
          >
            <boxGeometry args={[0.12, tableTop - 0.1, 0.12]} />
            <Paint color={colours.darkWood} />
          </mesh>
        )),
      )}
      <mesh castShadow position={[0, tableTop - 0.07, 0]} receiveShadow>
        <boxGeometry args={[width, 0.14, depth]} />
        <Paint color={colours.wood} />
      </mesh>
      <mesh position={[0, tableTop, 0]} receiveShadow>
        <boxGeometry args={[width - rail, 0.02, depth - rail]} />
        <Paint color={colours.felt} />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh position={[0, tableTop + 0.03, side * (depth / 2 - rail / 2)]}>
            <boxGeometry args={[width, 0.05, rail]} />
            <Paint color={colours.rail} />
          </mesh>
          <mesh position={[side * (width / 2 - rail / 2), tableTop + 0.03, 0]}>
            <boxGeometry args={[rail, 0.05, depth]} />
            <Paint color={colours.rail} />
          </mesh>
        </group>
      ))}
      {pockets.map(([x, z]) => (
        <mesh
          key={`${x}${z}`}
          position={[x * (width / 2 - rail), tableTop + 0.057, z * (depth / 2 - rail)]}
        >
          <cylinderGeometry args={[0.05, 0.05, 0.01, 12]} />
          <Paint color={colours.screen} />
        </mesh>
      ))}
      {busy ? (
        <RollingBalls />
      ) : (
        <group name="racked balls" position={[0, tableTop + ball, 0]}>
          {balls.map(({ x, z, colour }) => (
            <mesh key={`${x}${z}`} position={[x, 0, z]}>
              <sphereGeometry args={[ball, 10, 8]} />
              <Paint color={colour} />
            </mesh>
          ))}
        </group>
      )}
    </group>
  );
};
