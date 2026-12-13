import type { IFirestoreRulesModelConstructor } from "@firestore-rules/model";

import {
  aquaticPlantKinds,
  collections,
  mostOfOneSupply,
  type PetDocument,
  petFoodKinds,
  type PetSuppliesDocument,
  petSuppliesId,
  petSupplyFor,
  type PetSupplyKind,
  petSupplyKinds,
  type PlantingDocument,
} from "@cribbit/models";

import { allOf, field, incoming, signedInUid, stampedNow, stored } from "./conditions";
import { createContentRules } from "./contentRules";
import { inCrib, paidForPetSupplies } from "./purses";
import type { RootFunctions } from "./rootFunctions";

/**
 * How many of `kind` the supplies in `data` (rules source) hold: none if
 * there's no count for it, as in supplies stored before the shop sold it.
 */
const stockIn = (data: string, kind: PetSupplyKind): string => {
  return `${field<PetSuppliesDocument>(data, "stock")}.get('${kind}', 0)`;
};

/** How many of `kind` grow in the planting at `path` (rules source), none if it isn't there. */
const plantedIn = (path: string, when: "before" | "after", kind: PetSupplyKind): string => {
  const [exists, get] = when === "before" ? ["exists", "get"] : ["existsAfter", "getAfter"];

  return `(${exists}(${path}) ? ${field<PlantingDocument>(`${get}(${path}).data`, "plants")}['${kind}'] : 0)`;
};

/** Which pet each food and toy is for, as a rules map. */
const supplyFor = Object.entries(petSupplyFor)
  .map(([kind, species]) => `'${kind}': '${species}'`)
  .join(", ");

/**
 * What the crib has from the pet shop. Any member may buy more, as
 * themselves, but only as the same write pays for it (see
 * `createPursesRules`), and buying never takes any away. Otherwise a supply
 * only moves between here and a tank's planting, named by the change: every
 * plant there is counts the same in the two together before and after, so
 * nothing is planted that wasn't bought and nothing comes back that wasn't
 * planted. Or a pet eats, named by the change, as the same write records it
 * ate: one of what it ate goes, which must be food for its kind of pet. A
 * change of one kind leaves everything else as it is. Nobody takes the
 * supplies away.
 */
export const createPetSuppliesRules = (root: RootFunctions): IFirestoreRulesModelConstructor => {
  const change = field<PetSuppliesDocument>(incoming, "change");
  const planting = inCrib(collections.plantings, `$(${change}.id)`);
  const pet = inCrib(collections.pets, `$(${change}.id)`);
  const petAfter = `getAfter(${pet}).data`;
  const ate = field<PetDocument>(petAfter, "ate");
  const stamped = [
    `suppliesId == '${petSuppliesId}'`,
    `${field<PetSuppliesDocument>(incoming, "changedBy")} == ${signedInUid}`,
    stampedNow<PetSuppliesDocument>("changedAt"),
  ];
  const bought = (before: (kind: PetSupplyKind) => string): string =>
    allOf(
      `${change}.kind == 'bought'`,
      `${change}.id == ${signedInUid}`,
      ...petSupplyKinds.map((kind) =>
        allOf(
          `${stockIn(incoming, kind)} is int`,
          `${stockIn(incoming, kind)} >= ${before(kind)}`,
          `${stockIn(incoming, kind)} <= ${mostOfOneSupply}`,
        ),
      ),
      paidForPetSupplies,
    );
  // One check that nothing else moved, rather than one for each supply, keeps
  // a write well inside the thousand expressions the rules may evaluate.
  const onlyMoved = (kinds: string): string =>
    `${field<PetSuppliesDocument>(incoming, "stock")}.diff(${field<PetSuppliesDocument>(stored, "stock")}).affectedKeys().hasOnly(${kinds})`;
  const moved = allOf(
    `${change}.kind in ['planted', 'unplanted']`,
    onlyMoved(`[${aquaticPlantKinds.map((kind) => `'${kind}'`).join(", ")}]`),
    ...aquaticPlantKinds.map((kind) =>
      allOf(
        `${stockIn(incoming, kind)} >= 0`,
        `${stockIn(incoming, kind)} + ${plantedIn(planting, "after", kind)} == ${stockIn(stored, kind)} + ${plantedIn(planting, "before", kind)}`,
      ),
    ),
  );

  const eaten = allOf(
    `${change}.kind == 'eaten'`,
    `${field<PetDocument>(petAfter, "fedAt")} != ${field<PetDocument>(`get(${pet}).data`, "fedAt")}`,
    `{${supplyFor}}[${ate}] == ${field<PetDocument>(petAfter, "species")}`,
    `${ate} in [${petFoodKinds.map((kind) => `'${kind}'`).join(", ")}]`,
    onlyMoved(`[${ate}]`),
    `${field<PetSuppliesDocument>(stored, "stock")}.get(${ate}, 0) >= 1`,
    `${field<PetSuppliesDocument>(incoming, "stock")}[${ate}] == ${field<PetSuppliesDocument>(stored, "stock")}[${ate}] - 1`,
  );

  return createContentRules(root, {
    path: `/${collections.petSupplies}/{suppliesId}`,
    isValid: root.isPetSupplies,
    onCreate: [...stamped, bought(() => "0")],
    onUpdate: [
      ...stamped,
      `(${bought((kind) => stockIn(stored, kind))}) || (${moved}) || (${eaten})`,
    ],
    onDelete: ["false"],
  });
};
