import { FirestoreRulesModel, type IFirestoreRulesModelConstructor } from "@firestore-rules/model";

import { collections, type CribDocument, hostedClaim } from "@punktown/models";

import { createBriefsRules } from "./briefs";
import {
  allOf,
  anyOf,
  call,
  changesOnly,
  type Condition,
  field,
  incoming,
  rule,
  signedInUid,
  stampedNow,
  stored,
  unchanged,
} from "./conditions";
import { createConsultsRules } from "./consults";
import {
  createChatsRules,
  createCrittersRules,
  createFurnitureRules,
  createHooksRules,
  createKeepsakesRules,
  createPlansRules,
  createPluginsRules,
} from "./cribContents";
import { createFreeWillsRules } from "./freeWills";
import { createHiresRules } from "./hires";
import { createLarderRules } from "./larder";
import { createLeasesRules } from "./leases";
import { createMealsRules } from "./meals";
import { createMembersRules } from "./members";
import { createMemoriesRules } from "./memories";
import { createOrdersRules } from "./orders";
import { createPetsRules } from "./pets";
import { createPetSuppliesRules } from "./petSupplies";
import { createPlantingsRules } from "./plantings";
import { createPursesRules } from "./purses";
import type { RootFunctions } from "./rootFunctions";
import { createRunnersRules } from "./runners";
import { createSchedulesRules } from "./schedules";
import { createBoardsRules, createCardsRules, createSheetsRules } from "./storage";
import { createTalliesRules } from "./tallies";
import { createTanksRules } from "./tanks";
import { createTasksRules } from "./tasks";
import { createViewAsksRules, createViewReadingsRules, createViewsRules } from "./views";

/**
 * Cribs, and everything inside them. Only members see a crib. Every member
 * sets and keeps the shared clock; only the owner renames it, chooses where it
 * runs, says whose daylight it follows, limits how long a task may run, chooses whether accepted work's pull request is merged, or deletes it. PunkTown's server finds the cribs chosen to be hosted and
 * keeps their clocks running, and may do nothing else to them.
 */
export const createCribsRules = (root: RootFunctions): IFirestoreRulesModelConstructor => {
  const clock = field<CribDocument>(incoming, "clock");
  const storedClock = field<CribDocument>(stored, "clock");
  // Setting the clock, or starting it again after it stopped: it counts on from
  // this moment by the server's time, and is kept as of now.
  const clockSet = allOf(`${clock}.setAt == request.time`, `${clock}.keptAt == request.time`);
  // Keeping it running: the stamp moves on and nothing else changes, so the
  // time everyone works out runs on without a jump.
  const clockKept = allOf(
    `${clock}.keptAt == request.time`,
    `${clock}.minute == ${storedClock}.minute`,
    `${clock}.speed == ${storedClock}.speed`,
    `${clock}.setAt == ${storedClock}.setAt`,
  );
  const isHosted = `${field<CribDocument>(stored, "hosting")} == 'hosted'`;
  // Cribs made before tasks had a time limit lack one. Whoever keeps the
  // clock fills it in as no limit, so a crib keeps running however long its
  // owner is away; only the owner ever sets a limit.
  // So do cribs made before accepted work could be merged, which they fill
  // in as not merging; only the owner turns it on.
  const limit: keyof CribDocument = "taskLimitMinutes";
  const merges: keyof CribDocument = "mergeOnAccept";
  const changed = `${incoming}.diff(${stored}).affectedKeys()`;
  const leftOrFilledIn = (name: keyof CribDocument, value: string): string =>
    anyOf(
      `!${changed}.hasAny(['${name}'])`,
      allOf(`!('${name}' in ${stored})`, `${field<CribDocument>(incoming, name)} == ${value}`),
    );
  const keepsOnly = allOf(
    changesOnly<CribDocument>("clock", limit, merges),
    leftOrFilledIn(limit, "null"),
    leftOrFilledIn(merges, "false"),
  );
  // The server keeps the clock as any runner does, but never sets it: the
  // minute and speed are the players' to choose.
  const serverKeepsClock = allOf(
    call(root.isHostingServer, "cribId"),
    keepsOnly,
    anyOf(clockKept, allOf(clockSet, `${clock}.speed == ${storedClock}.speed`)),
  );
  // Running on PunkTown's servers costs money, so only a subscriber chooses it.
  const mayHost = anyOf(
    `${field<CribDocument>(incoming, "hosting")} == 'local'`,
    `request.auth.token.get('${hostedClaim}', false) == true`,
  );

  return class extends FirestoreRulesModel {
    override get path(): string {
      return `/${collections.cribs}/{cribId}`;
    }

    override get(): Condition {
      return rule(anyOf(call(root.isCribMember, "cribId"), allOf(call(root.isServer), isHosted)));
    }

    // Only the server lists cribs, and only to find the hosted ones.
    override list(): Condition {
      return rule(allOf(call(root.isServer), isHosted));
    }

    // The crib is made in one batch with its owner's membership, so it is never
    // left with nobody able to open it.
    override create(): Condition {
      return rule(
        allOf(
          call(root.isCrib, incoming),
          `${field<CribDocument>(incoming, "ownerUid")} == ${signedInUid}`,
          stampedNow<CribDocument>("createdAt"),
          clockSet,
          mayHost,
          `existsAfter(/databases/$(database)/documents/${collections.cribs}/$(cribId)/${collections.members}/$(${signedInUid}))`,
        ),
      );
    }

    // A changed clock is stamped with the server's time, which is what every
    // player counts the crib's minutes on from. Cribs made before `hosting` or
    // `timeZone` existed lack them, so the owner may add them, `hosting` as `local`.
    // The time zone is the owner's own, so only they set it, as they do how
    // long a task may run, for the whole household.
    override update(): Condition {
      return rule(
        allOf(
          call(root.isCrib, incoming),
          unchanged<CribDocument>("ownerUid"),
          unchanged<CribDocument>("createdAt"),
          anyOf(
            allOf(
              call(root.isCribMember, "cribId"),
              anyOf(unchanged<CribDocument>("clock"), clockSet, clockKept),
              anyOf(
                keepsOnly,
                allOf(
                  call(root.isCribOwner, "cribId"),
                  changesOnly<CribDocument>("name", "clock", "hosting", "timeZone", limit, merges),
                  anyOf(unchanged<CribDocument>("hosting"), mayHost),
                ),
              ),
            ),
            serverKeepsClock,
          ),
        ),
      );
    }

    override delete(): Condition {
      return rule(call(root.isCribOwner, "cribId"));
    }

    get members(): void {
      return this.defineModel(createMembersRules(root));
    }

    get plans(): void {
      return this.defineModel(createPlansRules(root));
    }

    get critters(): void {
      return this.defineModel(createCrittersRules(root));
    }

    get tasks(): void {
      return this.defineModel(createTasksRules(root));
    }

    get furniture(): void {
      return this.defineModel(createFurnitureRules(root));
    }

    get purses(): void {
      return this.defineModel(createPursesRules(root));
    }

    get tallies(): void {
      return this.defineModel(createTalliesRules(root));
    }

    get larder(): void {
      return this.defineModel(createLarderRules(root));
    }

    get meals(): void {
      return this.defineModel(createMealsRules(root));
    }

    get orders(): void {
      return this.defineModel(createOrdersRules(root));
    }

    get tanks(): void {
      return this.defineModel(createTanksRules(root));
    }

    get petSupplies(): void {
      return this.defineModel(createPetSuppliesRules(root));
    }

    get plantings(): void {
      return this.defineModel(createPlantingsRules(root));
    }

    get pets(): void {
      return this.defineModel(createPetsRules(root));
    }

    get hooks(): void {
      return this.defineModel(createHooksRules(root));
    }

    get keepsakes(): void {
      return this.defineModel(createKeepsakesRules(root));
    }

    get views(): void {
      return this.defineModel(createViewsRules(root));
    }

    get viewReadings(): void {
      return this.defineModel(createViewReadingsRules(root));
    }

    get viewAsks(): void {
      return this.defineModel(createViewAsksRules(root));
    }

    get boards(): void {
      return this.defineModel(createBoardsRules(root));
    }

    get cards(): void {
      return this.defineModel(createCardsRules(root));
    }

    get sheets(): void {
      return this.defineModel(createSheetsRules(root));
    }

    get briefs(): void {
      return this.defineModel(createBriefsRules(root));
    }

    get schedules(): void {
      return this.defineModel(createSchedulesRules(root));
    }

    get freeWills(): void {
      return this.defineModel(createFreeWillsRules(root));
    }

    get memories(): void {
      return this.defineModel(createMemoriesRules(root));
    }

    get plugins(): void {
      return this.defineModel(createPluginsRules(root));
    }

    get chats(): void {
      return this.defineModel(createChatsRules(root));
    }

    get consults(): void {
      return this.defineModel(createConsultsRules(root));
    }

    get hires(): void {
      return this.defineModel(createHiresRules(root));
    }

    get runners(): void {
      return this.defineModel(createRunnersRules(root));
    }

    get leases(): void {
      return this.defineModel(createLeasesRules(root));
    }
  };
};
