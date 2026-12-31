import type {
  Basket,
  CheckoutCritter,
  Larder,
  PetBasket,
  SharedClock,
  StoredTank,
  TankCare,
} from "@punktown/crib";
import type {
  BriefStore,
  ChatStore,
  ConsultStore,
  Delivery,
  FreeWillStore,
  FurnishingsStore,
  HireStore,
  KeepsakeStore,
  MemoryStore,
  NewPet,
  NewPlugin,
  Purse,
  RunnerWrites,
  ScheduleStore,
  TaskWrites,
  ViewStore,
} from "@punktown/crib/firestore";
import type { FurnitureSetting, PlacedFurniture } from "@punktown/crib/ground";
import type { AquaticPlantKind, CribHosting, Errand, PermissionAnswer } from "@punktown/models";

import type { Account } from "../account/account";
import type { HomeAction } from "../building/homeAction";
import type { HomeChange } from "../building/homeChange";
import type { ClockSetting, CribSnapshot } from "./cribSnapshot";

/**
 * Reading and writing a crib, behind a seam the meadow depends on instead of
 * Firestore. `firestoreCribStore` implements it; tests hand in a stand-in.
 */
export type CribStore = RunnerWrites &
  TaskWrites & {
    /**
     * The critters' chats on the bench, which a checkout's agent takes part
     * in when the desktop app runs it, as the terminal's does.
     */
    readonly chats: Pick<ChatStore, "watch" | "start" | "say" | "end">;
    /**
     * What critters walk over and ask each other, which a checkout's agent
     * answers for its own when the desktop app runs it.
     */
    readonly consults: Pick<ConsultStore, "watch" | "answer">;
    /**
     * Who works for whom, which anyone here can suggest or end, and a
     * checkout's agent has its say in when the desktop app runs it.
     */
    readonly hires: Pick<HireStore, "offer" | "answer" | "end">;
    /** What each critter remembers, which its person can change here and it answers from. */
    readonly memories: Pick<MemoryStore, "read" | "write" | "unfile">;
    /**
     * What pieces show from the crib's plugins, which a checkout's critter
     * builds and keeps current when the desktop app runs it.
     */
    readonly views: ViewStore;
    /** Shows something on a piece's hook, as a view does at each reading. */
    readonly setHook: FurnishingsStore["setHook"];
    /**
     * Where a checkout's agent leaves a keepsake of its work, such as the
     * pull request it was delivered in, when the desktop app runs it.
     */
    readonly keepsakes: Pick<KeepsakeStore, "leave">;
    /**
     * Who each critter is, which the person running it writes here, and the
     * desktop app reads as each of a checkout's tasks starts.
     */
    readonly briefs: Pick<BriefStore, "read" | "write">;
    /** When each critter works, which its person sets here and the desktop app keeps it to. */
    readonly schedules: ScheduleStore;
    /** What each critter does with its own time, which the desktop app has it decide. */
    readonly freeWills: FreeWillStore;
    /**
     * The crib to open for this person: `preferred` if they're still in it,
     * otherwise the one they own, or else the one they joined first. Someone
     * in no crib at all has one founded for them, so a first visit opens
     * straight onto a meadow.
     */
    openCrib(account: Account, preferred: string | null): Promise<string>;
    /**
     * Founds a crib of their own for someone who so far is only in cribs
     * they were invited into, and says where it is.
     */
    foundCrib(account: Account): Promise<string>;
    /** Renames the crib, which only its owner may. */
    renameCrib(cribId: string, name: string): Promise<void>;
    /**
     * Moves a checkout's critter in, if it isn't in the crib already, with
     * its needs starting at the clock's minute: its own critter, known by its
     * home, or one of its crew, by `id`. The desktop app does this for a
     * checkout it runs, as the terminal does for its own.
     */
    moveIn(
      cribId: string,
      critter: CheckoutCritter & { readonly id?: string },
      clock: SharedClock,
    ): Promise<void>;
    /** Calls back with the whole crib whenever any part of it changes; returns how to stop. */
    watch(
      cribId: string,
      onChange: (crib: CribSnapshot) => void,
      onError: (error: unknown) => void,
    ): () => void;
    /** Sets the shared clock, counting on from `clock.minute` as of now. */
    setClock(cribId: string, clock: ClockSetting): Promise<void>;
    /** Chooses where the crib runs: on its players' computers, or PunkTown's servers. */
    setHosting(cribId: string, hosting: CribHosting): Promise<void>;
    /** Limits how long its tasks may run before their runners stop them, which only its owner may. */
    setTaskLimit(cribId: string, minutes: number | null): Promise<void>;
    /** Chooses whether accepting a pull request's work merges it too, which only its owner may. */
    setMergeOnAccept(cribId: string, on: boolean): Promise<void>;
    /** Says which time zone the crib's daylight follows, which only its owner may. */
    setTimeZone(cribId: string, timeZone: string): Promise<void>;
    /**
     * Answers a critter's question, if it still waits on question
     * `questionId`: once answered, or once its agent moves on, it isn't
     * anybody's to answer.
     */
    answerQuestion(
      cribId: string,
      critterId: string,
      questionId: string,
      answer: PermissionAnswer,
      uid: string,
    ): Promise<void>;
    /** Stores a new plugin under `plugin.id`, added by `uid`. */
    addPlugin(cribId: string, uid: string, plugin: NewPlugin): Promise<void>;
    removePlugin(cribId: string, pluginId: string): Promise<void>;
    /** Makes one stroke of building on the stored plan, as a transaction. */
    editPlan(cribId: string, uid: string, action: HomeAction): Promise<HomeChange>;
    restorePlan(cribId: string, uid: string, change: HomeChange): Promise<boolean>;
    /**
     * Stores a new piece of furniture under `piece.id`, placed by `uid`, and
     * pays its price from `purse`, the crib's acorns as last heard, in the
     * same write. The rules refuse a piece the purse can't cover. A treasure
     * is free, under its kind as its id, and the rules refuse one the crib
     * hasn't found. A tank comes freshly kept as of `minute`, the meadow
     * minute it's bought.
     */
    placeFurniture(
      cribId: string,
      uid: string,
      piece: PlacedFurniture,
      purse: Purse,
      minute: number,
    ): Promise<void>;
    moveFurniture(cribId: string, id: string, setting: FurnitureSetting): Promise<void>;
    /** Takes a piece away, giving its price back to the crib, as `uid`. */
    removeFurniture(cribId: string, id: string, uid: string): Promise<void>;
    /**
     * Delivers `basket` to the crib's larder as `uid`, paying for each
     * grocery from `purse` in the write that delivers it, given the `larder`
     * last heard. The rules refuse a grocery the purse can't cover, and the
     * rest of the basket with it.
     */
    orderGroceries(
      cribId: string,
      uid: string,
      basket: Basket,
      purse: Purse,
      larder: Larder,
    ): Promise<Delivery>;
    /** Sends a critter to a piece to do `errand`, as `uid`, over whatever it was sent to do before. */
    sendCritter(
      cribId: string,
      uid: string,
      critterId: string,
      furnitureId: string,
      errand: Errand,
    ): Promise<void>;
    /**
     * Does `care` for the tank `furnitureId` at the meadow `minute`, as `uid`,
     * given how it was `known` to be kept (`null` for never), leaving its
     * other care as it was.
     */
    keepTank(
      cribId: string,
      uid: string,
      furnitureId: string,
      care: TankCare,
      minute: number,
      known: StoredTank | null,
    ): Promise<void>;
    /** Buys `basket` from the pet shop as `uid`, paid for from `purse` in the same write. */
    buyPetSupplies(cribId: string, uid: string, basket: PetBasket, purse: Purse): Promise<void>;
    /** Moves one `plant` from the crib's supplies into the tank `furnitureId`, as `uid`. */
    plant(cribId: string, uid: string, furnitureId: string, plant: AquaticPlantKind): Promise<void>;
    /** Moves one `plant` out of the tank `furnitureId`, back into the crib's supplies, as `uid`. */
    takeOutPlant(
      cribId: string,
      uid: string,
      furnitureId: string,
      plant: AquaticPlantKind,
    ): Promise<void>;
    /** Brings `pet` home as `uid` at the meadow `minute`, paid for from `purse` in the same write. */
    adoptPet(cribId: string, uid: string, pet: NewPet, minute: number, purse: Purse): Promise<void>;
    /** Calls the pet `petId` `name`, as `uid`. */
    renamePet(cribId: string, uid: string, petId: string, name: string): Promise<void>;
  };
