import { type ThreeEvent, useFrame } from "@react-three/fiber";
import { useRef, useState } from "react";
import type { Group } from "three";

import type { PetCoat, PetSpecies } from "@cribbit/models";

import { distance } from "../../../building/geometry/vec2";
import type { NavBlocker } from "../../../building/navigation/navBlockers";
import { phaseOf } from "../../../critters/phaseOf";
import {
  type Journey,
  journeyAt,
  planJourney,
  standingAt,
  type Target,
} from "../../../critters/walking/journey";
import { turnToward } from "../../../critters/walking/walking";
import type { PlacedPet } from "../../../pets/petPlaces";
import { PetBowl } from "./PetBowl";
import { PetFigure } from "./PetFigure/PetFigure";
import { petPostureAt } from "./petPosture";
import { PetToy } from "./PetToy";

/** The height of the grass, where a pet's paws rest. */
const ground = -0.03;

/** How far behind its middle a pet's hindquarters are, which it sits back on. */
const haunches = 0.18;

/** How far in front of it a pet's bowl or toy is set down. */
const reach = { cat: 0.4, dog: 0.48 } as const;

/** Where a pet is going, as a journey's last stop. */
const destinationOf = (placed: PlacedPet): Target => {
  return { spot: placed.spot, facing: placed.facing, linger: 0, pose: "rest" };
};

type WalkingPetProps = {
  readonly species: PetSpecies;
  readonly coat: PetCoat;
  readonly placed: PlacedPet;
  /** Everything it walks around, as the critters do. */
  readonly blockers: readonly NavBlocker[];
  /** Skip walking, bobbing and wagging, for people who ask for less motion. */
  readonly still: boolean;
  /** What clicking it does in this mode, if anything: in Live, it opens its card. */
  readonly onChoose: ((petId: string) => void) | null;
};

/**
 * One cat or dog, which trots to wherever its day takes it and then does it
 * there: sits with its tail swishing, eats with its head in its bowl, waits
 * by an empty bowl wagging, pounces about its toy, or curls up on its side
 * to nap, breathing slowly. Nobody steers it; clicking it in Live only opens
 * its card. Like a critter, it moves in `useFrame` from refs by a clock of
 * its own, so walking never re-renders React, and it stands where it belongs
 * when the meadow opens.
 */
export const WalkingPet = ({
  species,
  coat,
  placed,
  blockers,
  still,
  onChoose,
}: WalkingPetProps) => {
  const body = useRef<Group>(null);
  const pivot = useRef<Group>(null);
  const tail = useRef<Group>(null);
  const toy = useRef<Group>(null);
  const clock = useRef(0);
  const journey = useRef<Journey>(standingAt(destinationOf(placed)));
  const routed = useRef(placed.spot);
  const [start] = useState(placed);
  const phase = phaseOf(placed.id, 10);

  useFrame((_, delta) => {
    const group = body.current;

    if (group === null || pivot.current === null) {
      return;
    }

    clock.current += delta;

    const now = clock.current;

    if (distance(routed.current, placed.spot) > 0) {
      const here = journeyAt(journey.current, now - journey.current.setOff);

      journey.current = still
        ? standingAt(destinationOf(placed), now)
        : planJourney(blockers, here.at, [destinationOf(placed)], now);
      routed.current = placed.spot;
    }

    const point = journeyAt(journey.current, now - journey.current.setOff);
    const arrived = point.since !== null;
    const posture = petPostureAt(arrived ? placed.pose : "walk", point.since ?? now, phase, still);

    group.position.set(point.at.x, ground + posture.lift, point.at.z);
    group.rotation.y = still ? point.facing : turnToward(group.rotation.y, point.facing, delta);
    pivot.current.rotation.set(posture.pitch, 0, posture.roll);
    pivot.current.scale.setScalar(posture.breath);

    if (tail.current !== null) {
      tail.current.rotation.y = posture.tail;
    }

    if (toy.current !== null) {
      toy.current.visible = arrived;
      toy.current.position.y = still ? 0 : Math.abs(Math.sin((now + phase) * 5 + 1.6)) * 0.1;
    }
  });

  return (
    <group
      name={`pet ${placed.id}`}
      {...(onChoose === null
        ? {}
        : {
            onPointerDown: (event: ThreeEvent<PointerEvent>) => {
              event.stopPropagation();

              if (event.button === 0) {
                onChoose(placed.id);
              }
            },
          })}
      position={[start.spot.x, ground, start.spot.z]}
      ref={body}
      rotation-y={start.facing}
    >
      <group position={[0, 0, -haunches]} ref={pivot}>
        <group position={[0, 0, haunches]}>
          <PetFigure coat={coat} species={species} tail={tail} />
        </group>
      </group>
      {(placed.pose === "eat" || placed.pose === "beg") && (
        <group position={[0, 0, reach[species]]}>
          <PetBowl food={placed.food} species={species} />
        </group>
      )}
      {placed.toy !== null && (
        <group position={[0, 0, reach[species]]} ref={toy} visible={false}>
          <PetToy toy={placed.toy} />
        </group>
      )}
    </group>
  );
};
