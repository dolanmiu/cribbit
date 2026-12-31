import type { IFirestoreRulesModelConstructor } from "@firestore-rules/model";

import {
  aquaticPlantKinds,
  collections,
  type FurnitureDocument,
  type PetSuppliesDocument,
  petSuppliesId,
  type PlantingDocument,
  plantRoom,
} from "@punktown/models";

import { allOf, field, incoming, signedInUid, stampedNow } from "./conditions";
import { createContentRules } from "./contentRules";
import { inCrib } from "./purses";
import type { RootFunctions } from "./rootFunctions";

/**
 * What grows in each aquarium, under the id of its piece. Any member may
 * plant in a tank or take a plant out, as themselves and just now, but only
 * as the same write moves it out of the crib's supplies or back in (whose
 * own rules count every plant), and only up to the room the tank has for
 * them: a tank with no room listed, such as a terrarium, takes none. A
 * planting goes with its tank, so it's cleared only as the piece is put
 * away in the same write.
 */
export const createPlantingsRules = (root: RootFunctions): IFirestoreRulesModelConstructor => {
  const piece = inCrib(collections.furniture, "$(furnitureId)");
  const supplies = `getAfter(${inCrib(collections.petSupplies, petSuppliesId)}).data`;
  const suppliesChange = field<PetSuppliesDocument>(supplies, "change");
  const room = Object.entries(plantRoom)
    .map(([kind, plants]) => `'${kind}': ${plants}`)
    .join(", ");
  const kind = field<FurnitureDocument>(`getAfter(${piece}).data`, "kind");
  const planted = aquaticPlantKinds
    .map((each) => `${field<PlantingDocument>(incoming, "plants")}['${each}']`)
    .join(" + ");
  const kept = [
    `existsAfter(${piece})`,
    `${planted} <= {${room}}[${kind}]`,
    `${field<PlantingDocument>(incoming, "changedBy")} == ${signedInUid}`,
    stampedNow<PlantingDocument>("changedAt"),
    allOf(
      `${suppliesChange}.kind in ['planted', 'unplanted']`,
      `${suppliesChange}.id == furnitureId`,
      `${field<PetSuppliesDocument>(supplies, "changedAt")} == request.time`,
    ),
  ];

  return createContentRules(root, {
    path: `/${collections.plantings}/{furnitureId}`,
    isValid: root.isPlanting,
    onCreate: kept,
    onUpdate: kept,
    onDelete: [`!existsAfter(${piece})`],
  });
};
