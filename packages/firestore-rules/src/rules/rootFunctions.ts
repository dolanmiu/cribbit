import type { BooleanFunction, NumberFunction } from "./conditions";

/**
 * The functions declared at the database root, as the collection modules see
 * them.
 *
 * The generator only emits a `function` for a getter declared directly on the
 * class it renders, so these are written out on the root model rather than
 * mixed in. Handing the root to each module behind this type lets every
 * collection live in its own file without importing the root back.
 */
export type RootFunctions = {
  readonly isSignedIn: BooleanFunction;
  readonly isCribMember: BooleanFunction;
  readonly isCribMemberAfter: BooleanFunction;
  readonly isCribOwner: BooleanFunction;
  readonly isServer: BooleanFunction;
  readonly isServerEntry: BooleanFunction;
  readonly isHostingServer: BooleanFunction;
  readonly isCribRunner: BooleanFunction;
  readonly furniturePrice: NumberFunction;
  readonly groceryPrice: NumberFunction;
  readonly basketCost: NumberFunction;
  readonly purseMoves: BooleanFunction;
  readonly suppliesGrew: BooleanFunction;
  readonly plantsAddUp: BooleanFunction;
  readonly isUser: BooleanFunction;
  readonly isInvite: BooleanFunction;
  readonly isCrib: BooleanFunction;
  readonly isMember: BooleanFunction;
  readonly isPlan: BooleanFunction;
  readonly isCritter: BooleanFunction;
  readonly isBrief: BooleanFunction;
  readonly isSchedule: BooleanFunction;
  readonly isFreeWill: BooleanFunction;
  readonly isMemory: BooleanFunction;
  readonly isTask: BooleanFunction;
  readonly isFurniture: BooleanFunction;
  readonly isHook: BooleanFunction;
  readonly isView: BooleanFunction;
  readonly isViewReading: BooleanFunction;
  readonly isViewAsk: BooleanFunction;
  readonly isKeepsake: BooleanFunction;
  readonly isBoard: BooleanFunction;
  readonly isCard: BooleanFunction;
  readonly isSheet: BooleanFunction;
  readonly isPlugin: BooleanFunction;
  readonly isPurse: BooleanFunction;
  readonly isTallies: BooleanFunction;
  readonly isLarder: BooleanFunction;
  readonly isMeal: BooleanFunction;
  readonly isOrder: BooleanFunction;
  readonly isTank: BooleanFunction;
  readonly isPetSupplies: BooleanFunction;
  readonly isPlanting: BooleanFunction;
  readonly isPet: BooleanFunction;
  readonly isChat: BooleanFunction;
  readonly isConsult: BooleanFunction;
  readonly isHire: BooleanFunction;
  readonly isRunner: BooleanFunction;
  readonly isLease: BooleanFunction;
};
