import {
  furniturePrices,
  groceryKinds,
  groceryPrices,
  petSupplyKinds,
  petSupplyPrices,
  shopKinds,
} from "@punktown/models";

/** What `kind` (rules source) costs, looked up in a list of prices. */
const pricedIn = <Kind extends string>(
  kinds: readonly Kind[],
  prices: Readonly<Record<Kind, number>>,
  kind: string,
): string => `{${kinds.map((each) => `'${each}': ${prices[each]}`).join(", ")}}[${kind}]`;

/**
 * What a piece of `kind` (rules source) costs, from the price list in
 * `@punktown/models`. A treasure has no price, so looking one up fails the
 * rule: nothing buys a treasure or sells one back for acorns.
 */
export const furniturePriceOf = (kind: string): string =>
  pricedIn(shopKinds, furniturePrices, kind);

/**
 * What one of grocery `kind` (rules source) costs, from the price list in
 * `@punktown/models`. Anything that isn't a grocery has no price, so looking
 * one up fails the rule.
 */
export const groceryPriceOf = (kind: string): string => pricedIn(groceryKinds, groceryPrices, kind);

/**
 * What a basket from the pet shop cost, from how many of each supply the crib
 * holds `after` it and held `before` (rules source for each). Every supply
 * has to be counted after it, so none arrives unpriced.
 */
export const basketCostOf = (after: string, before: string): string =>
  petSupplyKinds
    .map((kind) => `${petSupplyPrices[kind]} * (${after}['${kind}'] - ${before}.get('${kind}', 0))`)
    .join(" + ");
