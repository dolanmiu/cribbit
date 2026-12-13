import type { IFirestoreRulesModelConstructor } from "@firestore-rules/model";

import {
  acornSettings,
  collections,
  type FurnitureDocument,
  furniturePrices,
  groceryKinds,
  groceryPrices,
  type LarderDocument,
  mainPurseId,
  type PurseDocument,
  shopKinds,
  type TaskDocument,
} from "@cribbit/models";

import { allOf, anyOf, field, incoming, signedInUid, stampedNow, stored } from "./conditions";
import { createContentRules } from "./contentRules";
import type { RootFunctions } from "./rootFunctions";

/** A document in the crib the rule is matching, by collection and a path segment. */
export const inCrib = (collection: string, segment: string): string => {
  return `/databases/$(database)/documents/${collections.cribs}/$(cribId)/${collection}/${segment}`;
};

/** The crib's purse, for rules on what changes it alongside. */
const purse = inCrib(collections.purses, mainPurseId);

/**
 * What a piece of `kind` (rules source) costs, from the price list in
 * `@cribbit/models`. A treasure has no price, so looking one up fails the
 * rule: nothing buys a treasure or sells one back for acorns.
 */
const priceOf = (kind: string): string => {
  const prices = shopKinds.map((each) => `'${each}': ${furniturePrices[each]}`).join(", ");

  return `{${prices}}[${kind}]`;
};

/**
 * What one of grocery `kind` (rules source) costs, from the price list in
 * `@cribbit/models`. Anything that isn't a grocery has no price, so looking
 * one up fails the rule.
 */
const groceryPriceOf = (kind: string): string => {
  const prices = groceryKinds.map((each) => `'${each}': ${groceryPrices[each]}`).join(", ");

  return `{${prices}}[${kind}]`;
};

/**
 * A crib's acorns. Any member may change them, but only by what the same
 * write does elsewhere in the crib: a task moving to done earns `perTask`, a
 * piece appearing costs its price, one disappearing gives its price back, and
 * more of a grocery in the larder costs its price for each one more.
 * A task earns once, on the write that ends it, and the count never goes
 * below nothing, so a purchase the purse can't cover is refused whole. A crib
 * that has never earned or spent counts on from its starting acorns, and
 * nobody takes the purse away, since that would start it over.
 */
export const createPursesRules = (root: RootFunctions): IFirestoreRulesModelConstructor => {
  const change = field<PurseDocument>(incoming, "change");
  const acorns = field<PurseDocument>(incoming, "acorns");
  const task = inCrib(collections.tasks, `$(${change}.id)`);
  const piece = inCrib(collections.furniture, `$(${change}.id)`);
  const kindOf = (data: string): string => field<FurnitureDocument>(data, "kind");
  const grocery = inCrib(collections.larder, `$(${change}.id)`);
  const delivered = field<LarderDocument>(`getAfter(${grocery}).data`, "count");
  const hadBefore = field<LarderDocument>(`get(${grocery}).data`, "count");
  const groceryPrice = groceryPriceOf(`${change}.id`);
  const stateOf = (data: string): string => field<TaskDocument>(data, "state");
  const movedFrom = (before: string): string =>
    anyOf(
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
        `${acorns} == ${before} - ${priceOf(kindOf(`getAfter(${piece}).data`))}`,
      ),
      allOf(
        `${change}.kind == 'sold'`,
        `exists(${piece})`,
        `!existsAfter(${piece})`,
        `${acorns} == ${before} + ${priceOf(kindOf(`get(${piece}).data`))}`,
      ),
      // The first of a grocery the crib has ever had, and more of one it has had before.
      allOf(
        `${change}.kind == 'groceries'`,
        `!exists(${grocery})`,
        `${delivered} > 0`,
        `${acorns} == ${before} - ${groceryPrice} * ${delivered}`,
      ),
      allOf(
        `${change}.kind == 'groceries'`,
        `exists(${grocery})`,
        `${delivered} > ${hadBefore}`,
        `${acorns} == ${before} - ${groceryPrice} * (${delivered} - ${hadBefore})`,
      ),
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
