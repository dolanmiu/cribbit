import type { IFirestoreRulesModelConstructor } from "@firestore-rules/model";

import {
  collections,
  petCoats,
  type PetDocument,
  type PetSuppliesDocument,
  petSuppliesId,
} from "@punktown/models";

import { allOf, field, incoming, signedInUid, stampedNow, stored } from "./conditions";
import { createContentRules } from "./contentRules";
import { inCrib, paidForPet } from "./purses";
import type { RootFunctions } from "./rootFunctions";

/** The coats each pet comes in, as a rules map from species to a list. */
const coatsBySpecies = Object.entries(petCoats)
  .map(([species, coats]) => `'${species}': [${coats.map((coat) => `'${coat}'`).join(", ")}]`)
  .join(", ");

/**
 * The crib's cats and dogs. Any member may adopt one, as themselves and
 * just now, in a coat its kind comes in, but only as the same write pays
 * for it (see `createPursesRules`); it comes home fed and having eaten
 * nothing yet. After that what it is, its coat and when and by whom it was
 * adopted never change. A member may rename it, or record a meal it ate,
 * which only goes with the same write taking that meal out of the crib's
 * supplies (whose own rules check it's food for this pet). Nobody gives a
 * pet back.
 */
export const createPetsRules = (root: RootFunctions): IFirestoreRulesModelConstructor => {
  const supplies = `getAfter(${inCrib(collections.petSupplies, petSuppliesId)}).data`;
  const suppliesChange = field<PetSuppliesDocument>(supplies, "change");
  const of = (data: string, key: keyof PetDocument): string => field<PetDocument>(data, key);
  const stamped = [
    `${of(incoming, "changedBy")} == ${signedInUid}`,
    stampedNow<PetDocument>("changedAt"),
  ];
  const kept = (["species", "coat", "adoptedAt", "adoptedBy"] as const).map(
    (key) => `${of(incoming, key)} == ${of(stored, key)}`,
  );
  const renamed = allOf(
    `${of(incoming, "fedAt")} == ${of(stored, "fedAt")}`,
    `${of(incoming, "ate")} == ${of(stored, "ate")}`,
  );
  const fed = allOf(
    `${of(incoming, "fedAt")} > ${of(stored, "fedAt")}`,
    `${suppliesChange}.kind == 'eaten'`,
    `${suppliesChange}.id == petId`,
    `${field<PetSuppliesDocument>(supplies, "changedAt")} == request.time`,
  );

  return createContentRules(root, {
    path: `/${collections.pets}/{petId}`,
    isValid: root.isPet,
    onCreate: [
      ...stamped,
      `${of(incoming, "adoptedBy")} == ${signedInUid}`,
      `${of(incoming, "fedAt")} == ${of(incoming, "adoptedAt")}`,
      `${of(incoming, "ate")} == null`,
      `${of(incoming, "coat")} in {${coatsBySpecies}}[${of(incoming, "species")}]`,
      paidForPet("petId"),
    ],
    onUpdate: [...stamped, ...kept, `(${renamed}) || (${fed})`],
    onDelete: ["false"],
  });
};
