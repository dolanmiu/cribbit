import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group } from "three";

import type { CritterSpecies } from "@punktown/models";

import type { Aura } from "../../../critters/needs/aura";
import { figureHeights } from "../CritterFigure/figureHeights";

/** The moment a still meadow shows, for people who ask for less motion. */
const stillMoment = 0.8;

/** How many wisps of stink rise off a grubby critter, and how many puffs make up each. */
const wisps = 3;
const puffsPerWisp = 5;

/** How long a wisp takes to rise and fade, in seconds. */
const wispLife = 2.4;

/** The green-grey of a whiff, and the gold of a sparkle. */
const colours = { whiff: "#8f9d58", fly: "#3f4a42", sparkle: "#fff3b0" } as const;

/** Where each sparkle twinkles about a fresh critter: across, as a share of its height up, and forward. */
const sparkles: readonly (readonly [number, number, number])[] = [
  [-0.42, 0.8, 0.1],
  [0.38, 1, 0.05],
  [0.48, 0.42, 0.15],
  [-0.4, 0.28, 0.2],
  [0.05, 1.12, -0.1],
  [-0.15, 0.6, 0.42],
  [0.25, 0.7, -0.35],
];

type FreshnessProps = {
  readonly aura: Aura;
  readonly species: CritterSpecies;
  readonly still: boolean;
};

/**
 * Wavy wisps of stink rising off a grubby critter's head, with a fly buzzing
 * round it, or sparkles twinkling about one fresh from a wash, so how clean a
 * critter is shows across the meadow without opening its card. Each wisp is
 * a few puffs on a wavy path, smaller as they rise.
 */
export const Freshness = ({ aura, species, still }: FreshnessProps) => {
  const group = useRef<Group>(null);
  // Above the tips of its ears, so a rabbit's stink rises clear of them.
  const top = figureHeights[species];

  useFrame(({ clock }) => {
    const seconds = still ? stillMoment : clock.elapsedTime;
    const parts = group.current?.children ?? [];

    parts.forEach((part, index) => {
      if (aura === "fresh") {
        // Each sparkle twinkles in turn, a tall thin star, gone between twinkles.
        const twinkle = Math.max(0, Math.sin(seconds * 2.6 + index * 1.9)) ** 2;

        part.scale.set(twinkle, twinkle * 1.7, twinkle * 0.35);
        part.rotation.z = seconds * 1.5 + index;
        return;
      }

      if (part.name === "fly") {
        part.position.set(
          Math.cos(seconds * 4.3) * 0.38,
          top - 0.15 + Math.sin(seconds * 13) * 0.05,
          Math.sin(seconds * 4.3) * 0.38,
        );
        return;
      }

      const wisp = Math.floor(index / puffsPerWisp);
      const puff = index % puffsPerWisp;
      const through = (seconds / wispLife + wisp / wisps + puff * 0.09) % 1;

      part.position.set(
        (wisp - 1) * 0.2 + Math.sin(through * 2 * Math.PI * 1.5 + wisp * 2) * 0.08,
        top - 0.1 + through * 0.6,
        0,
      );
      part.scale.setScalar(0.085 * (1 - 0.7 * through));
    });
  });

  if (aura === "fresh") {
    return (
      <group name="sparkles" ref={group}>
        {sparkles.map(([x, up, z]) => (
          <mesh key={`${x}${up}`} position={[x, up * top, z]} scale={0}>
            <octahedronGeometry args={[0.1, 0]} />
            <meshBasicMaterial color={colours.sparkle} />
          </mesh>
        ))}
      </group>
    );
  }

  return (
    <group name="stink" ref={group}>
      {Array.from({ length: wisps * puffsPerWisp }, (_, index) => (
        <mesh key={index} scale={0}>
          <sphereGeometry args={[1, 8, 6]} />
          <meshToonMaterial color={colours.whiff} opacity={0.85} transparent />
        </mesh>
      ))}
      <mesh name="fly" position={[0.38, top - 0.15, 0]}>
        <sphereGeometry args={[0.04, 6, 4]} />
        <meshBasicMaterial color={colours.fly} />
      </mesh>
    </group>
  );
};
