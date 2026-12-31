import type { ReactNode } from "react";

import { furnitureSpecs } from "@punktown/crib";
import { householdScale, type Spot } from "@punktown/crib/ground";
import type { CritterSpecies } from "@punktown/models";

import type { PlacedCritter } from "../../critters/places/critterPlaces";
import { showerHead, waterLine } from "../../FurnitureModel/BathroomPieces/Washing";
import { ArrivedAt } from "../ArrivedAt/ArrivedAt";
import { figureParts } from "../WalkingCritter/CritterFigure/figureParts";
import { ShowerSpray } from "./ShowerSpray";
import { Steam } from "./Steam";
import { Suds } from "./Suds";

/** The moment a still meadow holds its suds and steam at, for people who ask for less motion. */
const stillMoment = 1.7;

/** Where the bath's water is from a critter sat in it: back to the tub's middle. */
const tubMiddle = -furnitureSpecs.bathtub.seats[0].z;

/** How high a shower's tray stands whoever's in it. */
const trayTop = furnitureSpecs.shower.seats[0].rise;

type WashProps = {
  readonly species: CritterSpecies;
  readonly heldAt: number | null;
};

/**
 * What shows about a critter for each way of washing: water falling on it,
 * suds and steam in the shower; suds and steam off the bath's water; and
 * toothpaste froth at its mouth as it brushes its teeth. All of it stands
 * where the critter does, turned the way it faces.
 */
const washes = {
  shower: ({ heldAt }: WashProps) => (
    <>
      <group position={[0, showerHead.height, -showerHead.behind]}>
        <ShowerSpray fall={showerHead.height - 0.06} heldAt={heldAt} />
      </group>
      <group position={[0, trayTop, 0]}>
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
  readonly whereabouts: ReadonlyMap<string, Spot>;
  readonly still: boolean;
};

/** One critter's wash, which shows only once it has got where it washes. */
const WashingAt = ({ placed, species, whereabouts, still }: WashingAtProps) => {
  const Wash = washes[placed.pose];

  return (
    <ArrivedAt name={`washing ${placed.id}`} placed={placed} whereabouts={whereabouts}>
      <group scale={householdScale}>
        <Wash heldAt={still ? stillMoment : null} species={species} />
      </group>
    </ArrivedAt>
  );
};

type BathTimeProps = {
  /** Where each critter is going and what it does there, in the household's order. */
  readonly places: readonly PlacedCritter[];
  readonly critters: readonly { readonly id: string; readonly species: CritterSpecies }[];
  /** Where every critter is, as each keeps it while it walks. */
  readonly whereabouts: ReadonlyMap<string, Spot>;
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
