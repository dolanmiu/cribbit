import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group } from "three";

import { flowerBed } from "../../../critters/places/needSpots";

const butterflies = [
  { radius: 0.55, height: 0.75, speed: 0.9, offset: 0, color: "#f1c96e" },
  { radius: 0.4, height: 0.95, speed: -1.2, offset: 2.1, color: "#c992bd" },
  { radius: 0.7, height: 0.6, speed: 0.7, offset: 4.2, color: "#fff9e8" },
] as const;

type ButterflyProps = (typeof butterflies)[number] & { readonly still: boolean };

/** One butterfly, looping over the flower bed and flapping as it goes. */
const Butterfly = ({ radius, height, speed, offset, color, still }: ButterflyProps) => {
  const body = useRef<Group>(null);
  const left = useRef<Group>(null);
  const right = useRef<Group>(null);
  const clock = useRef(offset);

  useFrame((_, delta) => {
    if (still || body.current === null || left.current === null || right.current === null) {
      return;
    }

    clock.current += delta;

    const angle = clock.current * speed;
    const flap = Math.sin(clock.current * 14) * 0.9;

    body.current.position.set(
      Math.cos(angle) * radius,
      height + Math.sin(clock.current * 2.3) * 0.08,
      Math.sin(angle) * radius,
    );
    body.current.rotation.y = -angle + (speed > 0 ? 0 : Math.PI);
    left.current.rotation.z = flap;
    right.current.rotation.z = -flap;
  });

  return (
    <group name="butterfly" position={[radius, height, 0]} ref={body}>
      {[left, right].map((wing, index) => (
        <group key={index} ref={wing}>
          <mesh position={[index === 0 ? -0.05 : 0.05, 0, 0]} rotation-x={-Math.PI / 2}>
            <circleGeometry args={[0.05, 6]} />
            <meshBasicMaterial color={color} side={2} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

/**
 * Butterflies over the flower bed, for a critter short of fun to chase. They
 * keep still for people who ask for less motion.
 */
export const Butterflies = ({ still }: { readonly still: boolean }) => {
  return (
    <group name="butterflies" position={[flowerBed.x, 0, flowerBed.z]}>
      {butterflies.map((butterfly) => (
        <Butterfly key={butterfly.offset} {...butterfly} still={still} />
      ))}
    </group>
  );
};
