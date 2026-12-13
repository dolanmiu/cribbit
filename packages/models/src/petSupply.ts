import { limits } from "./limits";
import type { DocumentSchema, IntegerSpec, Timestamp } from "./schema";

/**
 * The plants the pet shop sells to grow in an aquarium, by the id the crib
 * keeps them under. What each looks like and where it grows is the crib's
 * business (`petSupplySpecs` in `@cribbit/crib`); listing them here lets the
 * rules charge for them and count them in and out of a tank.
 */
export const aquaticPlantKinds = [
  "eelgrass",
  "hornwort",
  "red-ludwigia",
  "amazon-sword",
  "java-fern",
  "moss-ball",
  "water-lily",
] as const;

export type AquaticPlantKind = (typeof aquaticPlantKinds)[number];

/**
 * Everything the pet shop sells. It's plants for the aquariums for now; food,
 * toys and beds come with the pets that want them.
 */
export const petSupplyKinds = [...aquaticPlantKinds] as const;

export type PetSupplyKind = (typeof petSupplyKinds)[number];

/**
 * What each pet supply costs in acorns. A plant costs a few, against a tank's
 * tens, so greening a tank is a treat a task or two pays for.
 */
export const petSupplyPrices: Readonly<Record<PetSupplyKind, number>> = {
  eelgrass: 4,
  hornwort: 3,
  "red-ludwigia": 5,
  "amazon-sword": 6,
  "java-fern": 5,
  "moss-ball": 2,
  "water-lily": 8,
};

/** Whether `kind` is something the pet shop sells. */
export const isPetSupply = (kind: string): kind is PetSupplyKind => {
  return (petSupplyKinds as readonly string[]).includes(kind);
};

/** How many of one supply a crib can keep, which is only a bound on the stored number. */
export const mostOfOneSupply = 999;

/** The id of the one supplies document each crib has. */
export const petSuppliesId = "main";

/**
 * What last changed the crib's supplies: some bought, a plant planted in a
 * tank, or plants taken out of one (or out of a tank put away).
 */
export const petSupplyChangeKinds = ["bought", "planted", "unplanted"] as const;

export type PetSupplyChangeKind = (typeof petSupplyChangeKinds)[number];

/**
 * What the crib has from the pet shop and hasn't used yet, under
 * `cribs/{cribId}/petSupplies/main`, as a count of every supply. It's one
 * document, unlike the larder's one a grocery, so a whole basket is paid for
 * in one write: the rules work out what it cost from how much more of each
 * there is. Every write moves every count on the server, by none for most, so
 * two players shopping at once both get what they paid for.
 */
export type PetSuppliesDocument = {
  readonly stock: Readonly<Record<PetSupplyKind, number>>;
  readonly change: {
    readonly kind: PetSupplyChangeKind;
    /** Who bought them, or the tank they went into or came out of. */
    readonly id: string;
  };
  readonly changedBy: string;
  readonly changedAt: Timestamp;
};

const count: IntegerSpec = { kind: "int", min: 0, max: mostOfOneSupply };

export const petSuppliesSchema: DocumentSchema<PetSuppliesDocument> = {
  stock: {
    kind: "shape",
    fields: Object.fromEntries(petSupplyKinds.map((kind) => [kind, count])) as DocumentSchema<
      Record<PetSupplyKind, number>
    >,
  },
  change: {
    kind: "shape",
    fields: {
      kind: { kind: "oneOf", values: petSupplyChangeKinds },
      id: { kind: "string", maxLength: limits.id },
    },
  },
  changedBy: { kind: "string", maxLength: limits.id },
  changedAt: { kind: "timestamp" },
};
