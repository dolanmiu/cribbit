import { mealsFor, petDoingAt, type PetStock, type StoredPet, toysOwned } from "@punktown/crib";
import type { Town, Vec2, WalkedFloors } from "@punktown/crib/ground";

import { petPlaces } from "../../pets/petPlaces";
import { WalkingPet } from "./WalkingPet/WalkingPet";

type MeadowPetsProps = {
  readonly pets: readonly StoredPet[];
  /** What the crib has in for them: the food they eat and the toys they play with. */
  readonly petStock: PetStock;
  /** The meadow minute, which says what each is doing. */
  readonly minute: number;
  /** The spots they go about between, near the heart of the home. */
  readonly haunts: readonly Vec2[];
  /** What they walk round, as the critters do; they keep to the ground themselves. */
  readonly floors: WalkedFloors;
  /** What's land, and so where they have to swim. */
  readonly town: Town;
  readonly still: boolean;
  /** What clicking a pet does in this mode, if anything: in Live, it opens its card. */
  readonly onPet: ((petId: string) => void) | null;
};

/**
 * The crib's cats and dogs, out about the home. Each one's day follows from
 * the clock, when it last ate and what the crib has in for it (`petDoingAt`),
 * so every player sees the same pet doing the same thing in the same spot,
 * and nothing is written as it goes about.
 */
export const MeadowPets = ({
  pets,
  petStock,
  minute,
  haunts,
  floors,
  town,
  still,
  onPet,
}: MeadowPetsProps) => {
  const doings = pets.map((pet) =>
    petDoingAt(pet, toysOwned(petStock, pet.species), mealsFor(petStock, pet.species) > 0, minute),
  );
  const places = petPlaces(pets, doings, haunts, minute);

  return (
    <group name="pets">
      {pets.map((pet, slot) => (
        <WalkingPet
          coat={pet.coat}
          floors={floors}
          key={pet.id}
          onChoose={onPet}
          placed={places[slot]}
          species={pet.species}
          still={still}
          town={town}
        />
      ))}
    </group>
  );
};
