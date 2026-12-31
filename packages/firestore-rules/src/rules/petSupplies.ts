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
} from "@punktown/models";

import { allOf, call, field, incoming, signedInUid, stampedNow, stored } from "./conditions";
import { createContentRules } from "./contentRules";
import { inCrib, paidForPetSupplies } from "./purses";
import type { RootFunctions } from "./rootFunctions";

/** How many of `kind` are in `counts` (rules source): none if it isn't counted, as before the shop sold it. */
const countIn = (counts: string, kind: PetSupplyKind): string => `${counts}.get('${kind}', 0)`;

/**
 * Whether no supply went down between the counts `before` and `after` (rules
 * source for each), or past the most a crib may hold.
 */
export const suppliesGrewFrom = (after: string, before: string): string =>
  allOf(
    ...petSupplyKinds.map((kind) =>
      allOf(
        `${countIn(after, kind)} is int`,
        `${countIn(after, kind)} >= ${countIn(before, kind)}`,
        `${countIn(after, kind)} <= ${mostOfOneSupply}`,
      ),
    ),
  );

/**
 * Whether every plant counts the same in the crib's supplies and a tank
 * together, before and after a write (rules source for the counts in each),
 * so none is made or lost on the way between them.
 */
export const plantsAddUpIn = (
  after: string,
  before: string,
  plantedAfter: string,
  plantedBefore: string,
): string =>
  allOf(
    ...aquaticPlantKinds.map((kind) =>
      allOf(
        `${countIn(after, kind)} >= 0`,
        `${countIn(after, kind)} + ${countIn(plantedAfter, kind)} == ${countIn(before, kind)} + ${countIn(plantedBefore, kind)}`,
      ),
    ),
  );

/** What grows in the planting at `path` (rules source): nothing if it isn't there. */
const plantedIn = (path: string, when: "before" | "after"): string => {
  const [exists, get] = when === "before" ? ["exists", "get"] : ["existsAfter", "getAfter"];

  return `(${exists}(${path}) ? ${field<PlantingDocument>(`${get}(${path}).data`, "plants")} : {})`;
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
  const stock = field<PetSuppliesDocument>(incoming, "stock");
  const stockBefore = field<PetSuppliesDocument>(stored, "stock");
  const bought = (before: string): string =>
    allOf(
      `${change}.kind == 'bought'`,
      `${change}.id == ${signedInUid}`,
      call(root.suppliesGrew, stock, before),
      paidForPetSupplies,
    );
  // One check that nothing else moved, rather than one for each supply, keeps
  // a write well inside the thousand expressions the rules may evaluate.
  const onlyMoved = (kinds: string): string =>
    `${stock}.diff(${stockBefore}).affectedKeys().hasOnly(${kinds})`;
  const moved = allOf(
    `${change}.kind in ['planted', 'unplanted']`,
    onlyMoved(`[${aquaticPlantKinds.map((kind) => `'${kind}'`).join(", ")}]`),
    call(
      root.plantsAddUp,
      stock,
      stockBefore,
      plantedIn(planting, "after"),
      plantedIn(planting, "before"),
    ),
  );

  const eaten = allOf(
    `${change}.kind == 'eaten'`,
    `${field<PetDocument>(petAfter, "fedAt")} != ${field<PetDocument>(`get(${pet}).data`, "fedAt")}`,
    `{${supplyFor}}[${ate}] == ${field<PetDocument>(petAfter, "species")}`,
    `${ate} in [${petFoodKinds.map((kind) => `'${kind}'`).join(", ")}]`,
    onlyMoved(`[${ate}]`),
    `${stockBefore}.get(${ate}, 0) >= 1`,
    `${stock}[${ate}] == ${stockBefore}[${ate}] - 1`,
  );

  return createContentRules(root, {
    path: `/${collections.petSupplies}/{suppliesId}`,
    isValid: root.isPetSupplies,
    onCreate: [...stamped, bought("{}")],
    onUpdate: [...stamped, `(${bought(stockBefore)}) || (${moved}) || (${eaten})`],
    onDelete: ["false"],
  });
};
