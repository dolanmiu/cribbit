import { FirestoreRulesModel } from "@firestore-rules/model";

import {
  boardSchema,
  briefSchema,
  cardSchema,
  chatSchema,
  collections,
  consultSchema,
  cribSchema,
  critterSchema,
  freeWillSchema,
  furnitureSchema,
  hireSchema,
  hookSchema,
  inviteSchema,
  keepsakeSchema,
  larderSchema,
  leaseSchema,
  mealSchema,
  memberSchema,
  memorySchema,
  orderSchema,
  petSchema,
  petSuppliesSchema,
  planSchema,
  plantingSchema,
  pluginSchema,
  purseSchema,
  runnerSchema,
  scheduleSchema,
  serverClaim,
  serverSchema,
  sheetSchema,
  talliesSchema,
  tankSchema,
  taskSchema,
  userSchema,
  viewAskSchema,
  viewReadingSchema,
  viewSchema,
} from "@punktown/models";

import {
  amount,
  type BooleanFunction,
  documentPath,
  type NumberFunction,
  rule,
  signedInUid,
  source,
} from "./conditions";
import { createCribsRules } from "./cribs";
import { createInvitesRules } from "./invites";
import { createMembershipsRules } from "./memberships";
import { plantsAddUpIn, suppliesGrewFrom } from "./petSupplies";
import { basketCostOf, furniturePriceOf, groceryPriceOf } from "./prices";
import { purseMovesBy } from "./purses";
import { matchesSchema } from "./schemaRules";
import { createServersRules } from "./servers";
import { createUsersRules } from "./users";

/**
 * The database root, and the model the build renders.
 *
 * Everything the collections share is declared here: who is signed in, who
 * belongs to or owns a crib, and one schema check per stored document, each
 * generated from that document's schema in `@punktown/models`. The collections
 * are assembled in their own modules, which receive this instance so they can
 * call these functions.
 *
 * Every function is a getter on this class itself, because the generator
 * collects functions from the rendered class's own prototype and silently
 * drops any it inherits. Anything not matched below is denied.
 */
export default class RootRules extends FirestoreRulesModel {
  override get path(): string {
    return "/databases/{database}/documents";
  }

  get isSignedIn(): BooleanFunction {
    return this.defineFunc(rule("request.auth != null"));
  }

  get isCribMember(): BooleanFunction {
    const cribId = this.args("cribId");
    const membership = documentPath(
      collections.cribs,
      `$(${source(cribId)})`,
      collections.members,
      `$(${signedInUid})`,
    );

    return this.defineFunc(
      rule(`(${source(this.isSignedIn.call([]))} && ${source(this.ctx.exists(membership))})`),
    );
  }

  // For writes: the membership as it will stand once the write lands, so the
  // batch that founds a crib can fill it in the same breath as making it.
  // Joining is held to its own rules, so nobody becomes a member this way who
  // could not have joined first.
  get isCribMemberAfter(): BooleanFunction {
    const cribId = this.args("cribId");
    const membership = documentPath(
      collections.cribs,
      `$(${source(cribId)})`,
      collections.members,
      `$(${signedInUid})`,
    );

    return this.defineFunc(
      rule(`(${source(this.isSignedIn.call([]))} && ${source(this.ctx.existsAfter(membership))})`),
    );
  }

  get isCribOwner(): BooleanFunction {
    const cribId = this.args("cribId");
    const crib = documentPath(collections.cribs, `$(${source(cribId)})`);

    return this.defineFunc(
      rule(
        `(${source(this.isSignedIn.call([]))} && ${source(this.ctx.get(crib))}.data.ownerUid == ${signedInUid})`,
      ),
    );
  }

  // PunkTown's own server account. Only a custom token minted with the
  // project's credentials carries the claim, never a person's sign-in.
  get isServer(): BooleanFunction {
    return this.defineFunc(
      rule(
        `(${source(this.isSignedIn.call([]))} && request.auth.token.get('${serverClaim}', false) == true)`,
      ),
    );
  }

  // The server, in a crib its owner chose to host. It runs the crib but is no
  // member: it reads and writes only what running a crib takes.
  get isHostingServer(): BooleanFunction {
    const cribId = this.args("cribId");
    const crib = documentPath(collections.cribs, `$(${source(cribId)})`);

    return this.defineFunc(
      rule(
        `(${source(this.isServer.call([]))} && ${source(this.ctx.get(crib))}.data.get('hosting', 'local') == 'hosted')`,
      ),
    );
  }

  // Whoever may run the crib: its members on their own computers, or the
  // server if the crib is hosted.
  get isCribRunner(): BooleanFunction {
    const cribId = this.args("cribId");

    return this.defineFunc(
      rule(
        `(${source(this.isCribMember.call([cribId]))} || ${source(this.isHostingServer.call([cribId]))})`,
      ),
    );
  }

  get furniturePrice(): NumberFunction {
    return this.defineFunc(amount(furniturePriceOf(source(this.args("kind")))));
  }

  get groceryPrice(): NumberFunction {
    return this.defineFunc(amount(groceryPriceOf(source(this.args("kind")))));
  }

  get basketCost(): NumberFunction {
    const after = source(this.args("after"));
    const before = source(this.args("before"));

    return this.defineFunc(amount(basketCostOf(after, before)));
  }

  get purseMoves(): BooleanFunction {
    // Its paths name the crib, though nothing here does.
    this.args("cribId");

    const change = source(this.args("change"));
    const acorns = source(this.args("acorns"));
    const before = source(this.args("before"));

    return this.defineFunc(rule(purseMovesBy(this, change, acorns, before)));
  }

  get suppliesGrew(): BooleanFunction {
    const after = source(this.args("after"));
    const before = source(this.args("before"));

    return this.defineFunc(rule(suppliesGrewFrom(after, before)));
  }

  get plantsAddUp(): BooleanFunction {
    const after = source(this.args("after"));
    const before = source(this.args("before"));
    const plantedAfter = source(this.args("plantedAfter"));
    const plantedBefore = source(this.args("plantedBefore"));

    return this.defineFunc(rule(plantsAddUpIn(after, before, plantedAfter, plantedBefore)));
  }

  get isUser(): BooleanFunction {
    return this.defineFunc(rule(matchesSchema(source(this.args("data")), userSchema)));
  }

  get isInvite(): BooleanFunction {
    return this.defineFunc(rule(matchesSchema(source(this.args("data")), inviteSchema)));
  }

  get isCrib(): BooleanFunction {
    return this.defineFunc(rule(matchesSchema(source(this.args("data")), cribSchema)));
  }

  get isMember(): BooleanFunction {
    return this.defineFunc(rule(matchesSchema(source(this.args("data")), memberSchema)));
  }

  get isPlan(): BooleanFunction {
    return this.defineFunc(rule(matchesSchema(source(this.args("data")), planSchema)));
  }

  get isCritter(): BooleanFunction {
    return this.defineFunc(rule(matchesSchema(source(this.args("data")), critterSchema)));
  }

  get isBrief(): BooleanFunction {
    return this.defineFunc(rule(matchesSchema(source(this.args("data")), briefSchema)));
  }

  get isSchedule(): BooleanFunction {
    return this.defineFunc(rule(matchesSchema(source(this.args("data")), scheduleSchema)));
  }

  get isFreeWill(): BooleanFunction {
    return this.defineFunc(rule(matchesSchema(source(this.args("data")), freeWillSchema)));
  }

  get isMemory(): BooleanFunction {
    return this.defineFunc(rule(matchesSchema(source(this.args("data")), memorySchema)));
  }

  get isTask(): BooleanFunction {
    return this.defineFunc(rule(matchesSchema(source(this.args("data")), taskSchema)));
  }

  get isFurniture(): BooleanFunction {
    return this.defineFunc(rule(matchesSchema(source(this.args("data")), furnitureSchema)));
  }

  get isPurse(): BooleanFunction {
    return this.defineFunc(rule(matchesSchema(source(this.args("data")), purseSchema)));
  }

  get isTallies(): BooleanFunction {
    return this.defineFunc(rule(matchesSchema(source(this.args("data")), talliesSchema)));
  }

  get isLarder(): BooleanFunction {
    return this.defineFunc(rule(matchesSchema(source(this.args("data")), larderSchema)));
  }

  get isMeal(): BooleanFunction {
    return this.defineFunc(rule(matchesSchema(source(this.args("data")), mealSchema)));
  }

  get isOrder(): BooleanFunction {
    return this.defineFunc(rule(matchesSchema(source(this.args("data")), orderSchema)));
  }

  get isTank(): BooleanFunction {
    return this.defineFunc(rule(matchesSchema(source(this.args("data")), tankSchema)));
  }

  get isPetSupplies(): BooleanFunction {
    return this.defineFunc(rule(matchesSchema(source(this.args("data")), petSuppliesSchema)));
  }

  get isPlanting(): BooleanFunction {
    return this.defineFunc(rule(matchesSchema(source(this.args("data")), plantingSchema)));
  }

  get isPet(): BooleanFunction {
    return this.defineFunc(rule(matchesSchema(source(this.args("data")), petSchema)));
  }

  get isHook(): BooleanFunction {
    return this.defineFunc(rule(matchesSchema(source(this.args("data")), hookSchema)));
  }

  get isView(): BooleanFunction {
    return this.defineFunc(rule(matchesSchema(source(this.args("data")), viewSchema)));
  }

  get isViewReading(): BooleanFunction {
    return this.defineFunc(rule(matchesSchema(source(this.args("data")), viewReadingSchema)));
  }

  get isViewAsk(): BooleanFunction {
    return this.defineFunc(rule(matchesSchema(source(this.args("data")), viewAskSchema)));
  }

  get isKeepsake(): BooleanFunction {
    return this.defineFunc(rule(matchesSchema(source(this.args("data")), keepsakeSchema)));
  }

  get isBoard(): BooleanFunction {
    return this.defineFunc(rule(matchesSchema(source(this.args("data")), boardSchema)));
  }

  get isCard(): BooleanFunction {
    return this.defineFunc(rule(matchesSchema(source(this.args("data")), cardSchema)));
  }

  get isSheet(): BooleanFunction {
    return this.defineFunc(rule(matchesSchema(source(this.args("data")), sheetSchema)));
  }

  get isPlugin(): BooleanFunction {
    return this.defineFunc(rule(matchesSchema(source(this.args("data")), pluginSchema)));
  }

  get isChat(): BooleanFunction {
    return this.defineFunc(rule(matchesSchema(source(this.args("data")), chatSchema)));
  }

  get isConsult(): BooleanFunction {
    return this.defineFunc(rule(matchesSchema(source(this.args("data")), consultSchema)));
  }

  get isHire(): BooleanFunction {
    return this.defineFunc(rule(matchesSchema(source(this.args("data")), hireSchema)));
  }

  get isRunner(): BooleanFunction {
    return this.defineFunc(rule(matchesSchema(source(this.args("data")), runnerSchema)));
  }

  get isLease(): BooleanFunction {
    return this.defineFunc(rule(matchesSchema(source(this.args("data")), leaseSchema)));
  }

  get isServerEntry(): BooleanFunction {
    return this.defineFunc(rule(matchesSchema(source(this.args("data")), serverSchema)));
  }

  get users(): void {
    return this.defineModel(createUsersRules(this));
  }

  get invites(): void {
    return this.defineModel(createInvitesRules(this));
  }

  get cribs(): void {
    return this.defineModel(createCribsRules(this));
  }

  get memberships(): void {
    return this.defineModel(createMembershipsRules(this));
  }

  get servers(): void {
    return this.defineModel(createServersRules(this));
  }
}
