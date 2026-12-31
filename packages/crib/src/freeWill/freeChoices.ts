import type { Errand, FurnitureKind, NeedKind } from "@punktown/models";

import { chooseMeal } from "../food/meal";
import { outdoorPastime, pastimeAt, pastimeWords } from "../needs/fun";
import { type CritterNeeds, needOrder, needSpecs } from "../needs/needs";
import { errandsAt } from "../orders/order";
import type { RunningCrib, StoredCritter } from "../runningCrib";

/**
 * Something a critter with nothing to do could do, with what it would be
 * doing in the HUD's words. None of it is work: a critter off its shift goes
 * about the meadow and talks to its neighbours, and touches nothing of its
 * person's.
 */
export type FreeChoice = { readonly words: string } & (
  | { readonly kind: "piece"; readonly furnitureId: string; readonly errand: Errand }
  /** Seeing to a need out in the meadow, where the household has no piece for it. */
  | { readonly kind: "outdoors"; readonly need: NeedKind }
  | { readonly kind: "chat"; readonly critterId: string }
  | { readonly kind: "potter" }
);

/** What a critter does at a piece, where the need it sees to there doesn't say. */
const pieceWords: Partial<Readonly<Record<FurnitureKind, string>>> = {
  armchair: "Sitting in the armchair",
  sofa: "Sitting on the sofa",
  beanbag: "Flopping on the beanbag",
  "tea-table": "Having tea",
  bathtub: "Having a bath",
  shower: "Having a shower",
};

const wordsAt = (kind: FurnitureKind, errand: Errand): string => {
  const pastime = pastimeAt[kind];

  if (errand === "meal") {
    return "Cooking something";
  }

  return (
    pieceWords[kind] ?? (pastime === undefined ? needSpecs[errand].activity : pastimeWords[pastime])
  );
};

/** What it would be doing out in the meadow for each need; a chat takes someone to chat to. */
const outdoorWords = (critterId: string): Partial<Readonly<Record<NeedKind, string>>> => ({
  hunger: needSpecs.hunger.activity,
  energy: needSpecs.energy.activity,
  fun: pastimeWords[outdoorPastime(critterId)],
  hygiene: needSpecs.hygiene.activity,
  comfort: needSpecs.comfort.activity,
});

/**
 * How full a need can be for seeing to it to be worth the walk out into the
 * meadow. A critter is done there as soon as the need is topped up, where one
 * at a piece stays a while whatever its needs.
 */
const worthTheWalk = 80;

/**
 * What `critter` could do with its own time at `minute`, each thing once
 * however many pieces it could do it at: use whatever the household has
 * built, make a meal if there's one to make, go out into the meadow for a
 * need nothing is built for, chat with any of `neighbours`, or just potter.
 */
export const freeChoices = (
  crib: Pick<RunningCrib, "furniture" | "larder">,
  critter: Pick<StoredCritter, "id">,
  { levels }: Pick<CritterNeeds, "levels">,
  minute: number,
  neighbours: readonly Pick<StoredCritter, "id" | "name">[],
): FreeChoice[] => {
  const kinds = crib.furniture.map(({ kind }) => kind);
  const canCook = chooseMeal(critter.id, minute, crib.larder, kinds) !== null;
  const atPieces = crib.furniture.flatMap(({ id, kind }) =>
    errandsAt(kind)
      .filter(({ errand }) => errand !== "meal" || canCook)
      .map(({ errand }) => ({
        kind: "piece" as const,
        furnitureId: id,
        errand,
        words: wordsAt(kind, errand),
      })),
  );
  const builtFor = new Set<Errand>(atPieces.map(({ errand }) => errand));
  const outdoors = outdoorWords(critter.id);

  return [
    ...atPieces.filter(
      ({ words }, index) => atPieces.findIndex((each) => each.words === words) === index,
    ),
    ...needOrder.flatMap((need): FreeChoice[] => {
      const words = outdoors[need];

      return words === undefined || builtFor.has(need) || levels[need] >= worthTheWalk
        ? []
        : [{ kind: "outdoors", need, words }];
    }),
    ...neighbours.map(({ id, name }) => ({
      kind: "chat" as const,
      critterId: id,
      words: `Chatting with ${name}`,
    })),
    { kind: "potter", words: "Pottering about the garden" },
  ];
};
