import type { PetFoodKind, PetSpecies } from "@punktown/models";

/** Each bowl's colour: a cat's pond-teal, a dog's terracotta. */
const bowlColours: Readonly<Record<PetSpecies, string>> = { cat: "#7dbcc5", dog: "#c9785f" };

/** What each food looks like in the bowl. */
const foodColours: Readonly<Record<PetFoodKind, string>> = {
  "tuna-tin": "#d9a3a0",
  "chicken-pouch": "#e8c99a",
  "cat-biscuits": "#c48b4a",
  "beef-tin": "#8a4a36",
  "dog-kibble": "#9a6a3d",
  "lamb-stew": "#b07a52",
};

type PetBowlProps = {
  readonly species: PetSpecies;
  /** What's in it, or nothing for an empty bowl its pet waits by. */
  readonly food: PetFoodKind | null;
};

/** A pet's bowl, set down where it eats: full while it eats, empty while it waits for food. */
export const PetBowl = ({ species, food }: PetBowlProps) => {
  return (
    <group name={food === null ? "empty bowl" : `bowl of ${food}`}>
      <mesh castShadow position={[0, 0.03, 0]}>
        <cylinderGeometry args={[0.11, 0.085, 0.06, 12, 1, true]} />
        <meshToonMaterial color={bowlColours[species]} side={2} />
      </mesh>
      <mesh position={[0, 0.002, 0]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[0.085, 12]} />
        <meshToonMaterial color={bowlColours[species]} />
      </mesh>
      {food !== null && (
        <mesh position={[0, 0.045, 0]} scale={[1, 0.35, 1]}>
          <sphereGeometry args={[0.09, 10, 6]} />
          <meshToonMaterial color={foodColours[food]} />
        </mesh>
      )}
    </group>
  );
};
