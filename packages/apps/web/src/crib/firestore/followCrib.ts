import { doc, type DocumentSnapshot, type Firestore, onSnapshot } from "firebase/firestore";

import {
  type Boards,
  type RunningCrib,
  type Sheet,
  type StoredBrief,
  type StoredChat,
  type StoredConsult,
  type StoredFreeWill,
  type StoredMemory,
  type StoredPlanting,
  type StoredSchedule,
  type StoredTank,
  type StoredView,
  type Tallies,
} from "@punktown/crib";
import {
  createBoardStore,
  createBriefStore,
  createChatStore,
  createConsultStore,
  createFreeWillStore,
  createFurnishingsStore,
  createKeepsakeStore,
  createMemoryStore,
  createPetStore,
  createPluginStore,
  createScheduleStore,
  createSheetStore,
  createTankStore,
  createViewStore,
  homePlanOf,
  type Purse,
  purseOf,
  purseRef,
  type StoredHook,
  type StoredKeepsake,
  type StoredPlugin,
  talliesOf,
  talliesRef,
  watchRunningCrib,
} from "@punktown/crib/firestore";
import type { HomePlan, PlacedFurniture } from "@punktown/crib/ground";
import { cribChildPath, mainPlanId, type PlanDocument } from "@punktown/models";

import type { CribMember } from "../cribMember";
import type { CribStore } from "../cribStore";
import { watchMembers } from "./members";

/**
 * Following a crib in Firestore for the meadow: every listener the crib's
 * snapshot is gathered from, brought together.
 */
export const followCrib = (db: Firestore): CribStore["watch"] => {
  const furnishings = createFurnishingsStore(db);
  const keepsakeStore = createKeepsakeStore(db);
  const chatStore = createChatStore(db);
  const consultStore = createConsultStore(db);
  const pluginStore = createPluginStore(db);
  const briefStore = createBriefStore(db);
  const scheduleStore = createScheduleStore(db);
  const freeWillStore = createFreeWillStore(db);
  const memoryStore = createMemoryStore(db);
  const boardStore = createBoardStore(db);
  const sheetStore = createSheetStore(db);
  const tankStore = createTankStore(db);
  const petStore = createPetStore(db);
  const viewStore = createViewStore(db);

  // The crib as runners see it (its larder too), its plan, its furniture,
  // its purse and its tallies are held back until all have reported once,
  // so the meadow never opens half-loaded, buys from a purse it hasn't
  // heard, takes the tallies it first hears for treasures just found, or
  // orders into a larder it thinks is empty; hooks, boards, sheets,
  // keepsakes, chats, consults, plugins, briefs, schedules, free wills, memories, members, tanks, views and
  // what's planted where only add to it, so they follow when heard: a tank not heard yet shows
  // freshly kept, and bare.
  return (cribId, onChange, onError) => {
    let running: RunningCrib | undefined;
    let home: HomePlan | undefined;
    let furniture: readonly PlacedFurniture[] | undefined;
    let hooks: readonly StoredHook[] = [];
    let keepsakes: readonly StoredKeepsake[] = [];
    let chats: readonly StoredChat[] = [];
    let consults: readonly StoredConsult[] = [];
    let plugins: readonly StoredPlugin[] = [];
    let briefs: readonly StoredBrief[] = [];
    let schedules: readonly StoredSchedule[] = [];
    let freeWills: readonly StoredFreeWill[] = [];
    let memories: readonly StoredMemory[] = [];
    let boards: Boards = { layouts: [], cards: [] };
    let sheets: readonly Sheet[] = [];
    let members: readonly CribMember[] = [];
    let tanks: readonly StoredTank[] = [];
    let plantings: readonly StoredPlanting[] = [];
    let views: readonly StoredView[] = [];
    let purse: Purse | undefined;
    let tallies: Tallies | undefined;
    const report = () => {
      if (
        running !== undefined &&
        home !== undefined &&
        furniture !== undefined &&
        purse !== undefined &&
        tallies !== undefined
      ) {
        onChange({
          ...running,
          home,
          furniture,
          hooks,
          boards,
          sheets,
          keepsakes,
          chats,
          consults,
          plugins,
          briefs,
          schedules,
          freeWills,
          memories,
          members,
          purse,
          tallies,
          tanks,
          plantings,
          views,
        });
      }
    };
    const listeners = [
      watchRunningCrib(
        db,
        cribId,
        (crib) => {
          running = crib;
          report();
        },
        onError,
      ),
      onSnapshot(
        doc(db, cribChildPath(cribId, "plans", mainPlanId)),
        (snapshot: DocumentSnapshot) => {
          home = homePlanOf(snapshot.data() as PlanDocument | undefined);
          report();
        },
        onError,
      ),
      furnishings.watch(
        cribId,
        (furnished) => {
          furniture = furnished.furniture;
          hooks = furnished.hooks;
          report();
        },
        onError,
      ),
      keepsakeStore.watch(
        cribId,
        (left) => {
          keepsakes = left;
          report();
        },
        onError,
      ),
      chatStore.watch(
        cribId,
        (said) => {
          chats = said;
          report();
        },
        onError,
      ),
      consultStore.watch(
        cribId,
        (asked) => {
          consults = asked;
          report();
        },
        onError,
      ),
      pluginStore.watch(
        cribId,
        (added) => {
          plugins = added;
          report();
        },
        onError,
      ),
      briefStore.watch(
        cribId,
        (written) => {
          briefs = written;
          report();
        },
        onError,
      ),
      scheduleStore.watch(
        cribId,
        (set) => {
          schedules = set;
          report();
        },
        onError,
      ),
      freeWillStore.watch(
        cribId,
        (said) => {
          freeWills = said;
          report();
        },
        onError,
      ),
      memoryStore.watch(
        cribId,
        (kept) => {
          memories = kept;
          report();
        },
        onError,
      ),
      boardStore.watch(
        cribId,
        (kept) => {
          boards = kept;
          report();
        },
        onError,
      ),
      sheetStore.watch(
        cribId,
        (filed) => {
          sheets = filed;
          report();
        },
        onError,
      ),
      tankStore.watch(
        cribId,
        (kept) => {
          tanks = kept;
          report();
        },
        onError,
      ),
      petStore.watchPlantings(
        cribId,
        (planted) => {
          plantings = planted;
          report();
        },
        onError,
      ),
      viewStore.watch(
        cribId,
        (built) => {
          views = built;
          report();
        },
        onError,
      ),
      watchMembers(
        db,
        cribId,
        (people) => {
          members = people;
          report();
        },
        onError,
      ),
      onSnapshot(
        purseRef(db, cribId),
        (snapshot: DocumentSnapshot) => {
          purse = purseOf(snapshot);
          report();
        },
        onError,
      ),
      onSnapshot(
        talliesRef(db, cribId),
        (snapshot: DocumentSnapshot) => {
          tallies = talliesOf(snapshot);
          report();
        },
        onError,
      ),
    ];

    return () => listeners.forEach((stop) => stop());
  };
};
