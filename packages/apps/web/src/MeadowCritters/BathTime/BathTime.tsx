import { useFrame } from "@react-three/fiber";
import { type ReactNode, useRef } from "react";
import type { Group } from "three";

import { furnitureSpecs } from "@cribbit/crib";
import type { CritterSpecies } from "@cribbit/models";

import { distance, type Vec2 } from "../../building/geometry/vec2";
import type { PlacedCritter } from "../../critters/places/critterPlaces";
import { showerHead, waterLine } from "../../FurnitureModel/BathroomPieces/Washing";
import { figureParts } from "../WalkingCritter/CritterFigure/figureParts";
import { ShowerSpray } from "./ShowerSpray";
import { Steam } from "./Steam";
import { Suds } from "./Suds";

/** How near where it's going a critter has to be for its wash to start showing. */
const arrivedWithin = 0.15;

/** The moment a still meadow holds its suds and steam at, for people who ask for less motion. */
const stillMoment = 1.7;

/** Where the bath's water is from a critter sat in it: back to the tub's middle. */
const tubMiddle = -furnitureSpecs.bathtub.seats[0].z;

type WashProps = {
  readonly species: CritterSpecies;
  /** How high it stands, as on a shower's tray. */
  readonly rise: number;
  readonly heldAt: number | null;
};

/**
 * What shows about a critter for each way of washing: water falling on it,
 * suds and steam in the shower; suds and steam off the bath's water; and
 * toothpaste froth at its mouth as it brushes its teeth. All of it stands
 * where the critter does, turned the way it faces.
 */
const washes = {
  shower: ({ rise, heldAt }: WashProps) => (
    <>
      <group position={[0, showerHead.height, -showerHead.behind]}>
        <ShowerSpray fall={showerHead.height - 0.06} heldAt={heldAt} />
      </group>
      <group position={[0, rise, 0]}>
        <Suds heldAt={heldAt} kind="shower" />
      </group>
      <group position={[0, 1, -0.1]}>
        <Steam heldAt={heldAt} />
      </group>
    </>
  ),
  soak: ({ heldAt }: WashProps) => (
    <group position={[0, waterLine, tubMiddle]}>
      <Suds heldAt={heldAt} kind="bath" />
      <Steam heldAt={heldAt} />
    </group>
  ),
  brush: ({ species, heldAt }: WashProps) => {
    const { mouth, front } = figureParts[species];

    return (
      <group position={[0, mouth, front + 0.04]}>
        <Suds heldAt={heldAt} kind="brush" />
      </group>
    );
  },
} as const satisfies Record<string, (props: WashProps) => ReactNode>;

type WashingPose = keyof typeof washes;

const isWashing = (pose: string): pose is WashingPose => pose in washes;

type WashingAtProps = {
  readonly placed: PlacedCritter & { readonly pose: WashingPose };
  readonly species: CritterSpecies;
  readonly whereabouts: ReadonlyMap<string, Vec2>;
  readonly still: boolean;
};

/** One critter's wash, which shows only once it has got where it washes. */
const WashingAt = ({ placed, species, whereabouts, still }: WashingAtProps) => {
  const group = useRef<Group>(null);
  const Wash = washes[placed.pose];

  useFrame(() => {
    const at = whereabouts.get(placed.id);

    if (group.current !== null) {
      group.current.visible = at !== undefined && distance(at, placed.spot) < arrivedWithin;
    }
  });

  return (
    <group
      name={`washing ${placed.id}`}
      position={[placed.spot.x, 0, placed.spot.z]}
      ref={group}
      rotation-y={placed.facing}
      visible={false}
    >
      <Wash heldAt={still ? stillMoment : null} rise={placed.rise} species={species} />
    </group>
  );
};

type BathTimeProps = {
  /** Where each critter is going and what it does there, in the household's order. */
  readonly places: readonly PlacedCritter[];
  readonly critters: readonly { readonly id: string; readonly species: CritterSpecies }[];
  /** Where every critter is, as each keeps it while it walks. */
  readonly whereabouts: ReadonlyMap<string, Vec2>;
  /** Hold the suds and steam still, for people who ask for less motion. */
  readonly still: boolean;
};

/**
 * The suds, steam and spray of every critter washing in the crib: in the
 * shower, in the bath, or brushing its teeth at the basin. It follows from
 * where each critter is placed and what it does there, so it starts once a
 * critter steps into the shower and stops when it steps out.
 */
export const BathTime = ({ places, critters, whereabouts, still }: BathTimeProps) => {
  return (
    <group name="bath time">
      {places.map((placed, slot) =>
        isWashing(placed.pose) ? (
          <WashingAt
            key={placed.id}
            placed={{ ...placed, pose: placed.pose }}
            species={critters[slot].species}
            still={still}
            whereabouts={whereabouts}
          />
        ) : null,
      )}
    </group>
  );
};
