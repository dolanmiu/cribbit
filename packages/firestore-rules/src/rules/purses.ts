import type { IFirestoreRulesModelConstructor } from "@firestore-rules/model";

import {
  acornSettings,
  collections,
  type FurnitureDocument,
  type LarderDocument,
  mainPurseId,
  type PetDocument,
  petPrices,
  petSpecies,
  type PetSuppliesDocument,
  petSuppliesId,
  type PurseDocument,
  type TaskDocument,
} from "@punktown/models";

import { allOf, anyOf, call, field, incoming, signedInUid, stampedNow, stored } from "./conditions";
import { createContentRules } from "./contentRules";
import type { RootFunctions } from "./rootFunctions";

/** A document in the crib the rule is matching, by collection and a path segment. */
export const inCrib = (collection: string, segment: string): string => {
  return `/databases/$(database)/documents/${collections.cribs}/$(cribId)/${collection}/${segment}`;
};

/** The crib's purse, for rules on what changes it alongside. */
const purse = inCrib(collections.purses, mainPurseId);

/** How `purseMoves` works out what each thing cost, as the root declares them. */
type Prices = Pick<RootFunctions, "furniturePrice" | "groceryPrice" | "basketCost">;

/**
 * Whether a purse that held `before` acorns and holds `acorns` now moved by
 * just what `change` says happened elsewhere in the same write (rules source
 * for each). It's the body of a function rather than written into the purse's
 * rules, which would hold every price twice, for a crib's first change and
 * for those after.
 */
export const purseMovesBy = (
  { furniturePrice, groceryPrice, basketCost }: Prices,
  change: string,
  acorns: string,
  before: string,
): string => {
  const task = inCrib(collections.tasks, `$(${change}.id)`);
  const piece = inCrib(collections.furniture, `$(${change}.id)`);
  const kindOf = (data: string): string => field<FurnitureDocument>(data, "kind");
  const grocery = inCrib(collections.larder, `$(${change}.id)`);
  const delivered = field<LarderDocument>(`getAfter(${grocery}).data`, "count");
  // None, for the first of a grocery the crib has ever had.
  const hadBefore = `(exists(${grocery}) ? ${field<LarderDocument>(`get(${grocery}).data`, "count")} : 0)`;
  const supplies = inCrib(collections.petSupplies, petSuppliesId);
  const suppliesAfter = `getAfter(${supplies}).data`;
  // Nothing, for the crib's first basket from the pet shop.
  const stockBefore = `(exists(${supplies}) ? ${field<PetSuppliesDocument>(`get(${supplies}).data`, "stock")} : {})`;
  const pet = inCrib(collections.pets, `$(${change}.id)`);
  const petPrice = `{${petSpecies.map((species) => `'${species}': ${petPrices[species]}`).join(", ")}}[${field<PetDocument>(`getAfter(${pet}).data`, "species")}]`;
  const stateOf = (data: string): string => field<TaskDocument>(data, "state");

  return anyOf(
    allOf(
      `${change}.kind == 'earned'`,
      `${stateOf(`get(${task}).data`)} != 'done'`,
      `${stateOf(`getAfter(${task}).data`)} == 'done'`,
      `${acorns} == ${before} + ${acornSettings.perTask}`,
    ),
    allOf(
      `${change}.kind == 'bought'`,
      `!exists(${piece})`,
      `existsAfter(${piece})`,
      `${acorns} == ${before} - ${call(furniturePrice, kindOf(`getAfter(${piece}).data`))}`,
    ),
    allOf(
      `${change}.kind == 'sold'`,
      `exists(${piece})`,
      `!existsAfter(${piece})`,
      `${acorns} == ${before} + ${call(furniturePrice, kindOf(`get(${piece}).data`))}`,
    ),
    allOf(
      `${change}.kind == 'groceries'`,
      `${delivered} > ${hadBefore}`,
      `${acorns} == ${before} - ${call(groceryPrice, `${change}.id`)} * (${delivered} - ${hadBefore})`,
    ),
    allOf(
      `${change}.kind == 'adopted'`,
      `!exists(${pet})`,
      `existsAfter(${pet})`,
      `${acorns} == ${before} - ${petPrice}`,
    ),
    allOf(
      `${change}.kind == 'pet-supplies'`,
      `${change}.id == '${petSuppliesId}'`,
      `${field<PetSuppliesDocument>(suppliesAfter, "change")}.kind == 'bought'`,
      `${field<PetSuppliesDocument>(suppliesAfter, "changedAt")} == request.time`,
      `${acorns} == ${before} - ${call(basketCost, field<PetSuppliesDocument>(suppliesAfter, "stock"), stockBefore)}`,
    ),
  );
};

/**
 * A crib's acorns. Any member may change them, but only by what the same
 * write does elsewhere in the crib: a task moving to done earns `perTask`, a
 * piece appearing costs its price, one disappearing gives its price back,
 * more of a grocery in the larder costs its price for each one more, and a
 * basket from the pet shop costs each supply's price for each one more.
 * A task earns once, on the write that ends it, and the count never goes
 * below nothing, so a purchase the purse can't cover is refused whole. A crib
 * that has never earned or spent counts on from its starting acorns, and
 * nobody takes the purse away, since that would start it over.
 */
export const createPursesRules = (root: RootFunctions): IFirestoreRulesModelConstructor => {
  const movedFrom = (before: string): string =>
    call(
      root.purseMoves,
      "cribId",
      field<PurseDocument>(incoming, "change"),
      field<PurseDocument>(incoming, "acorns"),
      before,
    );
  const stamped = [
    `purseId == '${mainPurseId}'`,
    `${field<PurseDocument>(incoming, "changedBy")} == ${signedInUid}`,
    stampedNow<PurseDocument>("changedAt"),
  ];

  return createContentRules(root, {
    path: `/${collections.purses}/{purseId}`,
    isValid: root.isPurse,
    onCreate: [...stamped, movedFrom(`${acornSettings.starting}`)],
    onUpdate: [...stamped, movedFrom(field<PurseDocument>(stored, "acorns"))],
    onDelete: ["false"],
  });
};

/**
 * A piece goes down only as the same write pays for it, so nothing in the
 * catalogue is free for skipping the purse. The purse's own rules check the
 * price; this checks that the purse was paid for this piece, by this write.
 */
export const paidFor = (itemId: string): string => {
  const after = `getAfter(${purse}).data`;

  return allOf(
    `${field<PurseDocument>(after, "change")}.kind == 'bought'`,
    `${field<PurseDocument>(after, "change")}.id == ${itemId}`,
    `${field<PurseDocument>(after, "changedAt")} == request.time`,
  );
};

/**
 * More of a grocery is delivered only as the same write pays for it, as a
 * piece goes down. The purse's own rules work out what it costs; this checks
 * the purse paid for this grocery, by this write.
 */
export const paidForGroceries = (groceryId: string): string => {
  const after = `getAfter(${purse}).data`;

  return allOf(
    `${field<PurseDocument>(after, "change")}.kind == 'groceries'`,
    `${field<PurseDocument>(after, "change")}.id == ${groceryId}`,
    `${field<PurseDocument>(after, "changedAt")} == request.time`,
  );
};

/**
 * A pet comes home only as the same write pays for it, as a piece goes
 * down. The purse's own rules check its price; this checks the purse paid
 * for this pet, by this write.
 */
export const paidForPet = (petId: string): string => {
  const after = `getAfter(${purse}).data`;

  return allOf(
    `${field<PurseDocument>(after, "change")}.kind == 'adopted'`,
    `${field<PurseDocument>(after, "change")}.id == ${petId}`,
    `${field<PurseDocument>(after, "changedAt")} == request.time`,
  );
};

/**
 * More pet supplies arrive only as the same write pays for them, as
 * groceries do. The purse's own rules work out what the basket cost; this
 * checks the purse paid the pet shop, by this write.
 */
export const paidForPetSupplies = allOf(
  `${field<PurseDocument>(`getAfter(${purse}).data`, "change")}.kind == 'pet-supplies'`,
  `${field<PurseDocument>(`getAfter(${purse}).data`, "change")}.id == '${petSuppliesId}'`,
  `${field<PurseDocument>(`getAfter(${purse}).data`, "changedAt")} == request.time`,
);
