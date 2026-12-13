import { useFrame } from "@react-three/fiber";
import { type ReactNode, useContext, useRef } from "react";
import type { Group } from "three";

import { furnitureSpecs, type TankBand } from "@cribbit/crib";

import { HeldStill } from "../heldStill";
import { Paint } from "../Paint";
import { furnitureColours as colours } from "../palette";
import { type CaseSize, Floor, GlassCase, Hood, TankStand } from "./Glass";
import { Bubbles, type FishSpec, Flakes, Swimmers } from "./Swimmers";
import { freshLook, type TankLook, type TankProps, waterLooks } from "./tankLook";

/** How many green patches grow on the back glass at each band of clean. */
const algaeAt: Readonly<Record<TankBand, number>> = { fine: 0, fading: 2, neglected: 6 };

/** A tank's water, filling `room` from its floor nearly to the top, tinted by how `clean` it is. */
const Water = ({ room, clean }: { readonly room: CaseSize; readonly clean: TankBand }) => {
  const { width, height, depth } = room;
  const water = waterLooks[clean];

  return (
    <group name="water">
      {Array.from({ length: algaeAt[clean] }, (_, index) => (
        <mesh
          key={index}
          position={[
            Math.sin(index * 2.3) * width * 0.4,
            height * (0.25 + 0.5 * Math.abs(Math.cos(index * 1.9))),
            -depth / 2 + 0.006,
          ]}
        >
          <circleGeometry args={[0.04 + (index % 3) * 0.02, 12]} />
          <Paint color="#6f8f4a" see={0.55} />
        </mesh>
      ))}
      <mesh position={[0, (height * 0.92) / 2, 0]}>
        <boxGeometry args={[width - 0.01, height * 0.92, depth - 0.01]} />
        <Paint color={water.colour} see={water.see} />
      </mesh>
    </group>
  );
};

/** A strand of waterweed `tall`, swaying in the current. */
const Weed = ({
  x,
  z,
  tall,
}: {
  readonly x: number;
  readonly z: number;
  readonly tall: number;
}) => {
  const weed = useRef<Group>(null);
  const still = useContext(HeldStill);

  useFrame(({ clock }) => {
    if (weed.current !== null) {
      weed.current.rotation.z = still ? 0 : 0.12 * Math.sin(clock.elapsedTime * 1.3 + x * 7);
    }
  });

  return (
    <group position={[x, 0, z]} ref={weed}>
      {[0, 1, 2].map((step) => (
        <mesh
          key={step}
          position={[0, tall * (0.2 + step * 0.3), 0]}
          rotation-z={(step - 1) * 0.15}
        >
          <coneGeometry args={[0.03 - step * 0.006, tall * 0.42, 6]} />
          <Paint color={step === 1 ? colours.moss : colours.sage} />
        </mesh>
      ))}
    </group>
  );
};

const bowl = { lift: 0.45, radius: 0.26 } as const;
/** How far up its side a fishbowl's water comes, as an angle down from the top. */
const brim = Math.PI * 0.3;

/** A round bowl on a little table, with a goldfish going round and round. */
export const Fishbowl = ({ busy, tank }: TankProps) => {
  const look = tank ?? freshLook;
  const { width, depth } = furnitureSpecs.fishbowl;
  const { lift, radius } = bowl;
  const water = waterLooks[look.clean];
  const room = { width: radius * 1.1, height: radius * 1.2, depth: radius };
  const surface = Math.cos(brim) * radius * 0.96;

  return (
    <group name="fishbowl">
      <TankStand depth={depth} height={lift} look="table" width={width} />
      <group position={[0, lift + radius * 0.92, 0]}>
        <mesh position={[0, -radius * 0.78, 0]} scale={[1, 0.3, 1]}>
          <sphereGeometry args={[radius * 0.6, 14, 8]} />
          <Paint color={colours.gravel} />
        </mesh>
        <group position={[0, -radius * 0.62, 0]}>
          <Swimmers
            busy={busy}
            fish={[{ colour: colours.goldfish, size: 0.075, lane: 0.5, speed: 1.4 }]}
            look={look}
            room={room}
          />
          {look.tended && <Flakes room={room} />}
        </group>
        <mesh position={[0, surface, 0]} rotation-x={-Math.PI / 2}>
          <circleGeometry args={[Math.sin(brim) * radius * 0.96, 24]} />
          <Paint color={water.colour} see={water.see} />
        </mesh>
        <mesh>
          <sphereGeometry args={[radius * 0.96, 24, 14, 0, Math.PI * 2, brim, Math.PI - brim]} />
          <Paint color={water.colour} see={water.see} />
        </mesh>
        <mesh>
          <sphereGeometry args={[radius, 24, 14, 0, Math.PI * 2, Math.PI * 0.12, Math.PI * 0.88]} />
          <Paint color={colours.glass} see={0.12} />
        </mesh>
        <mesh position={[0, Math.cos(Math.PI * 0.12) * radius, 0]} rotation-x={Math.PI / 2}>
          <torusGeometry args={[Math.sin(Math.PI * 0.12) * radius, 0.012, 6, 20]} />
          <Paint color={colours.glass} see={0.4} />
        </mesh>
      </group>
    </group>
  );
};

/** A tank of water on a stand, `room` inside, with whatever's in it drawn behind the glass. */
const Tank = ({
  lift,
  room,
  stand,
  look,
  children,
}: {
  readonly lift: number;
  readonly room: CaseSize;
  readonly stand: CaseSize;
  readonly look: TankLook;
  readonly children: ReactNode;
}) => {
  return (
    <>
      <TankStand {...stand} height={lift} look="cabinet" />
      <group position={[0, lift, 0]}>
        {children}
        {look.tended && <Flakes room={room} />}
        <Water clean={look.clean} room={room} />
        <GlassCase clean={look.clean} size={room} />
        <Hood room={room} />
      </group>
    </>
  );
};

const littleFish: readonly FishSpec[] = [
  { colour: colours.neon, size: 0.05, lane: 0.55, speed: 1.2 },
  { colour: colours.neon, size: 0.045, lane: 0.6, speed: 1.25 },
  { colour: colours.pink, size: 0.055, lane: 0.4, speed: 0.9 },
  { colour: colours.butter, size: 0.05, lane: 0.7, speed: 1 },
];

/** A tank of little fish on a cabinet, with waterweed, an air stone and a castle. */
export const FishTank = ({ busy, tank }: TankProps) => {
  const look = tank ?? freshLook;
  const { width, depth } = furnitureSpecs["fish-tank"];
  const room = { width: width - 0.1, height: 0.42, depth: depth - 0.08 };

  return (
    <group name="fish tank">
      <Tank look={look} lift={0.4} room={room} stand={{ width, depth, height: 0.4 }}>
        <Floor colour={colours.gravel} room={room} />
        <Weed tall={0.3} x={-0.38} z={-0.1} />
        <Weed tall={0.24} x={-0.3} z={-0.12} />
        <Weed tall={0.32} x={0.36} z={-0.1} />
        <group name="castle" position={[0.15, 0.04, -0.06]}>
          <mesh position={[0, 0.06, 0]}>
            <boxGeometry args={[0.14, 0.12, 0.1]} />
            <Paint color={colours.stone} />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * 0.07, 0.1, 0]}>
              <cylinderGeometry args={[0.03, 0.03, 0.2, 8]} />
              <Paint color={colours.stone} />
            </mesh>
          ))}
          <mesh position={[0, 0.04, 0.051]}>
            <circleGeometry args={[0.028, 10, 0, Math.PI]} />
            <Paint color={colours.darkStone} />
          </mesh>
        </group>
        <Bubbles room={room} x={-0.18} z={-0.1} />
        <Swimmers busy={busy} fish={littleFish} look={look} room={room} />
      </Tank>
    </group>
  );
};

const shoal: readonly FishSpec[] = [
  ...littleFish,
  { colour: colours.goldfish, size: 0.07, lane: 0.5, speed: 0.8 },
  { colour: colours.lilac, size: 0.06, lane: 0.35, speed: 0.95 },
  { colour: colours.neon, size: 0.045, lane: 0.65, speed: 1.3 },
  { colour: colours.coral, size: 0.065, lane: 0.45, speed: 0.85 },
];

/** A bit of coral: a stem with branches, each tipped with a bobble. */
const Coral = ({
  x,
  z,
  colour,
}: {
  readonly x: number;
  readonly z: number;
  readonly colour: string;
}) => {
  return (
    <group position={[x, 0.04, z]}>
      {[-0.5, 0, 0.6].map((lean, index) => (
        <group key={lean} rotation-z={lean}>
          <mesh position={[0, 0.07 + index * 0.02, 0]}>
            <cylinderGeometry args={[0.014, 0.02, 0.14 + index * 0.04, 6]} />
            <Paint color={colour} />
          </mesh>
          <mesh position={[0, 0.14 + index * 0.04, 0]}>
            <sphereGeometry args={[0.022, 8, 6]} />
            <Paint color={colour} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

/** A long aquarium on a cabinet: sand, coral, a treasure chest, two air stones and a shoal. */
export const Aquarium = ({ busy, tank }: TankProps) => {
  const look = tank ?? freshLook;
  const { width, depth } = furnitureSpecs.aquarium;
  const room = { width: width - 0.1, height: 0.5, depth: depth - 0.06 };

  return (
    <group name="aquarium">
      <Tank look={look} lift={0.38} room={room} stand={{ width, depth, height: 0.38 }}>
        <Floor colour={colours.gravel} room={room} />
        <Coral colour={colours.coral} x={-0.7} z={-0.1} />
        <Coral colour={colours.lilac} x={-0.5} z={-0.14} />
        <Coral colour={colours.pink} x={0.55} z={-0.12} />
        <Weed tall={0.36} x={0.8} z={-0.12} />
        <Weed tall={0.3} x={-0.85} z={-0.14} />
        <group name="treasure chest" position={[0.2, 0.04, 0.02]} rotation-y={-0.4}>
          <mesh position={[0, 0.04, 0]}>
            <boxGeometry args={[0.14, 0.08, 0.09]} />
            <Paint color={colours.darkWood} />
          </mesh>
          <mesh position={[-0.01, 0.1, -0.03]} rotation={[-0.7, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.045, 0.045, 0.14, 10, 1, false, 0, Math.PI]} />
            <Paint color={colours.brass} />
          </mesh>
          <mesh position={[0, 0.085, 0.01]}>
            <sphereGeometry args={[0.03, 8, 6]} />
            <Paint color={colours.butter} glow={colours.lampGlow} />
          </mesh>
        </group>
        {[-0.15, 0.42].map((x) => (
          <mesh key={x} position={[x, 0.05, 0.08]} scale={[1.4, 0.7, 1]}>
            <sphereGeometry args={[0.05, 10, 6]} />
            <Paint color={colours.darkStone} />
          </mesh>
        ))}
        <Bubbles room={room} x={-0.3} z={-0.15} />
        <Bubbles room={room} x={0.7} z={-0.16} />
        <Swimmers busy={busy} fish={shoal} look={look} room={room} />
      </Tank>
    </group>
  );
};
