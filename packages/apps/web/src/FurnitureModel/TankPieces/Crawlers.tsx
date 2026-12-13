import { useFrame } from "@react-three/fiber";
import { useContext, useRef } from "react";
import type { Group } from "three";

import { HeldStill } from "../heldStill";
import { Paint } from "../Paint";
import { furnitureColours as colours } from "../palette";
import type { CaseSize } from "./Glass";
import type { TankLook } from "./tankLook";

type CrawlerProps = {
  /** The floor it has the run of, from its middle. */
  readonly room: CaseSize;
  /** Whether a critter is watching, when it comes to the front to see. */
  readonly busy: boolean;
  readonly look: TankLook;
};

/** Back and forth between -1 and 1 over `period` seconds, resting a moment at each end. */
const pacing = (seconds: number, period: number): number => {
  const wave = Math.sin((seconds / period) * Math.PI * 2);

  return Math.max(-1, Math.min(1, wave * 1.3));
};

/** Eases `crawler` toward `x`, `z`, turning it to face the way it goes, `follow` of the way this frame. */
const creep = (crawler: Group, x: number, z: number, follow: number): void => {
  const was = { x: crawler.position.x, z: crawler.position.z };

  crawler.position.x += (x - was.x) * follow;
  crawler.position.z += (z - was.z) * follow;

  const moved = { x: crawler.position.x - was.x, z: crawler.position.z - was.z };

  if (Math.hypot(moved.x, moved.z) > 1e-4) {
    crawler.rotation.y = Math.atan2(-moved.z, moved.x);
  }
};

/**
 * A snail on its slow rounds of a terrarium's floor, which comes up to the
 * glass while a critter watches, and keeps in its shell while the terrarium
 * is parched.
 */
export const Snail = ({ room, busy, look }: CrawlerProps) => {
  const snail = useRef<Group>(null);
  const body = useRef<Group>(null);
  const still = useContext(HeldStill);
  const hiding = look.tend === "neglected";

  useFrame(({ clock }, delta) => {
    const seconds = still ? 3 : clock.elapsedTime;
    const follow = still ? 1 : 1 - Math.exp(-delta * 0.8);
    const along = pacing(seconds, 40) * room.width * 0.32;

    if (snail.current !== null && !hiding) {
      creep(snail.current, busy ? 0 : along, busy ? room.depth * 0.3 : -room.depth * 0.05, follow);
    }

    body.current?.scale.setScalar(hiding ? 0.3 : 1 + (still ? 0 : 0.04 * Math.sin(seconds * 2)));
  });

  return (
    <group name="snail" position={[0, 0.04, 0]} ref={snail}>
      <group ref={body}>
        <mesh position={[0.02, 0.015, 0]} scale={[2.2, 0.6, 0.9]}>
          <sphereGeometry args={[0.022, 10, 6]} />
          <Paint color={colours.skin} />
        </mesh>
        {[-1, 1].map((side) => (
          <mesh key={side} position={[0.06, 0.045, side * 0.01]} rotation-z={-0.3}>
            <cylinderGeometry args={[0.003, 0.003, 0.04, 4]} />
            <Paint color={colours.skin} />
          </mesh>
        ))}
      </group>
      <mesh position={[-0.01, 0.04, 0]}>
        <sphereGeometry args={[0.032, 12, 8]} />
        <Paint color={colours.snail} />
      </mesh>
      <mesh position={[-0.01, 0.04, 0]} scale={[1, 1, 1.15]}>
        <torusGeometry args={[0.018, 0.006, 6, 16]} />
        <Paint color={colours.darkWood} />
      </mesh>
    </group>
  );
};

/**
 * A gecko that climbs up and down its branch, `branch` its foot and top,
 * stopping now and then; comes down to the front glass and bobs its head
 * while a critter watches; and lies low by the pool while the vivarium is
 * parched.
 */
export const Gecko = ({
  room,
  busy,
  look,
  branch,
}: CrawlerProps & {
  readonly branch: readonly [readonly [number, number], readonly [number, number]];
}) => {
  const gecko = useRef<Group>(null);
  const head = useRef<Group>(null);
  const still = useContext(HeldStill);

  useFrame(({ clock }, delta) => {
    const seconds = still ? 5 : clock.elapsedTime;
    const follow = still ? 1 : 1 - Math.exp(-delta * 1.5);
    const [[footX, footY], [topX, topY]] = branch;
    const up = (pacing(seconds, 18) + 1) / 2;
    const climbing = !busy && look.tend !== "neglected";
    const x = climbing ? footX + (topX - footX) * up : busy ? 0 : room.width * 0.28;
    const y = climbing ? footY + (topY - footY) * up : 0.05;
    const z = busy ? room.depth * 0.32 : climbing ? -0.04 : room.depth * 0.15;

    if (gecko.current !== null) {
      creep(gecko.current, x, z, follow);
      gecko.current.position.y += (y - gecko.current.position.y) * follow;
      // Nose up the branch going up it, and down it coming down.
      gecko.current.rotation.z = climbing
        ? Math.atan2(topY - footY, topX - footX) * Math.sign(Math.cos(gecko.current.rotation.y))
        : 0;
    }

    if (head.current !== null) {
      head.current.rotation.z = busy && !still ? 0.25 * Math.abs(Math.sin(seconds * 4)) : 0;
    }
  });

  return (
    <group name="gecko" ref={gecko}>
      <mesh position={[0, 0.02, 0]} scale={[2.2, 0.7, 1]}>
        <sphereGeometry args={[0.03, 12, 8]} />
        <Paint color={colours.gecko} />
      </mesh>
      <group position={[0.07, 0.025, 0]} ref={head}>
        <mesh position={[0.02, 0, 0]} scale={[1.4, 0.8, 1]}>
          <sphereGeometry args={[0.022, 10, 8]} />
          <Paint color={colours.gecko} />
        </mesh>
        {[-1, 1].map((side) => (
          <mesh key={side} position={[0.028, 0.012, side * 0.014]}>
            <sphereGeometry args={[0.007, 6, 4]} />
            <Paint color={colours.darkSteel} />
          </mesh>
        ))}
      </group>
      <mesh position={[-0.1, 0.015, 0]} rotation-z={Math.PI / 2}>
        <coneGeometry args={[0.014, 0.1, 6]} />
        <Paint color={colours.gecko} />
      </mesh>
      {[-1, 1].flatMap((end) =>
        [-1, 1].map((side) => (
          <mesh key={`${end} ${side}`} position={[end * 0.035, 0.008, side * 0.03]}>
            <sphereGeometry args={[0.009, 6, 4]} />
            <Paint color={colours.sage} />
          </mesh>
        )),
      )}
    </group>
  );
};

/** A ladybird walking round the top of a mound of moss `across` wide, `high` at its top. */
export const Ladybird = ({ across, high }: { readonly across: number; readonly high: number }) => {
  const ladybird = useRef<Group>(null);
  const still = useContext(HeldStill);

  useFrame(({ clock }) => {
    const angle = still ? 1 : clock.elapsedTime * 0.5;
    const reach = across * 0.25;

    ladybird.current?.position.set(Math.cos(angle) * reach, high * 0.94, Math.sin(angle) * reach);
    ladybird.current?.rotation.set(0, -angle - Math.PI / 2, 0);
  });

  return (
    <group name="ladybird" ref={ladybird}>
      <mesh scale={[1.2, 0.7, 1]}>
        <sphereGeometry args={[0.014, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <Paint color={colours.ladybird} />
      </mesh>
      <mesh position={[0.015, 0.002, 0]}>
        <sphereGeometry args={[0.006, 6, 4]} />
        <Paint color={colours.darkSteel} />
      </mesh>
    </group>
  );
};
