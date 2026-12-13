import type { IFirestoreRulesModelConstructor } from "@firestore-rules/model";

import {
  aquaticPlantKinds,
  collections,
  type PetSuppliesDocument,
  petSuppliesId,
  type PetSupplyKind,
  petSupplyKinds,
  type PlantingDocument,
} from "@cribbit/models";

import { allOf, field, incoming, signedInUid, stampedNow, stored } from "./conditions";
import { createContentRules } from "./contentRules";
import { inCrib, paidForPetSupplies } from "./purses";
import type { RootFunctions } from "./rootFunctions";

/** How many of `kind` the supplies in `data` (rules source) hold. */
const stockIn = (data: string, kind: PetSupplyKind): string => {
  return `${field<PetSuppliesDocument>(data, "stock")}['${kind}']`;
};

/** How many of `kind` grow in the planting at `path` (rules source), none if it isn't there. */
const plantedIn = (path: string, when: "before" | "after", kind: PetSupplyKind): string => {
  const [exists, get] = when === "before" ? ["exists", "get"] : ["existsAfter", "getAfter"];

  return `(${exists}(${path}) ? ${field<PlantingDocument>(`${get}(${path}).data`, "plants")}['${kind}'] : 0)`;
};

/**
 * What the crib has from the pet shop. Any member may buy more, as
 * themselves, but only as the same write pays for it (see
 * `createPursesRules`), and buying never takes any away. Otherwise a supply
 * only moves between here and a tank's planting, named by the change: every
 * plant there is counts the same in the two together before and after, so
 * nothing is planted that wasn't bought and nothing comes back that wasn't
 * planted. Anything the pet shop sells that isn't a plant stays as it is.
 * Nobody takes the supplies away.
 */
export const createPetSuppliesRules = (root: RootFunctions): IFirestoreRulesModelConstructor => {
  const change = field<PetSuppliesDocument>(incoming, "change");
  const planting = inCrib(collections.plantings, `$(${change}.id)`);
  const isPlant = (kind: PetSupplyKind): boolean =>
    (aquaticPlantKinds as readonly string[]).includes(kind);
  const stamped = [
    `suppliesId == '${petSuppliesId}'`,
    `${field<PetSuppliesDocument>(incoming, "changedBy")} == ${signedInUid}`,
    stampedNow<PetSuppliesDocument>("changedAt"),
  ];
  const bought = (before: (kind: PetSupplyKind) => string): string =>
    allOf(
      `${change}.kind == 'bought'`,
      `${change}.id == ${signedInUid}`,
      ...petSupplyKinds.map((kind) => `${stockIn(incoming, kind)} >= ${before(kind)}`),
      paidForPetSupplies,
    );
  const moved = allOf(
    `${change}.kind in ['planted', 'unplanted']`,
    ...petSupplyKinds.map((kind) =>
      isPlant(kind)
        ? `${stockIn(incoming, kind)} + ${plantedIn(planting, "after", kind)} == ${stockIn(stored, kind)} + ${plantedIn(planting, "before", kind)}`
        : `${stockIn(incoming, kind)} == ${stockIn(stored, kind)}`,
    ),
  );

  return createContentRules(root, {
    path: `/${collections.petSupplies}/{suppliesId}`,
    isValid: root.isPetSupplies,
    onCreate: [...stamped, bought(() => "0")],
    onUpdate: [...stamped, `(${bought((kind) => stockIn(stored, kind))}) || (${moved})`],
    onDelete: ["false"],
  });
};
