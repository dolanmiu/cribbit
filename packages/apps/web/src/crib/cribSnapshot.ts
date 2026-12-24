import type { TaskAsks } from "@cribbit/core/ui/critters/TaskForm";
import type {
  Basket,
  Boards,
  CheckoutCritter,
  Larder,
  PetBasket,
  RunningCrib,
  ScheduleEdit,
  SharedClock,
  Sheet,
  StoredBrief,
  StoredChat,
  StoredConsult,
  StoredCritter,
  StoredFreeWill,
  StoredMemory,
  StoredPlanting,
  StoredSchedule,
  StoredTank,
  Tallies,
  TankCare,
} from "@cribbit/crib";
import type {
  BriefStore,
  ChatStore,
  ConsultStore,
  Delivery,
  FreeWillStore,
  KeepsakeStore,
  MemoryStore,
  NewBrief,
  NewPet,
  NewPlugin,
  Purse,
  RunnerWrites,
  ScheduleStore,
  StoredHook,
  StoredKeepsake,
  StoredPlugin,
  TaskWrites,
} from "@cribbit/crib/firestore";
import type { BuildPlan, FurnitureSetting, PlacedFurniture } from "@cribbit/crib/ground";
import type {
  AquaticPlantKind,
  CribHosting,
  Errand,
  PermissionAnswer,
  PetCoat,
  PetSpecies,
  ReviewVerdict,
} from "@cribbit/models";

import type { Account } from "../account/account";
import type { BuildAction } from "../building/plan/buildPlanReducer";
import type { PlanChange } from "../building/plan/planHistory";
import type { CribMember } from "./cribMember";

/**
 * Everything the meadow shows of a crib, as its listeners last reported it:
 * the crib as every runner sees it, plus the walls and furniture it draws,
 * what the furniture's hooks show, the kanban boards and notes agents keep, the
 * keepsakes finished work left, the chats critters' agents have on the bench,
 * what they ask each other, the plugins they're given, the people who share it,
 * the acorns it holds, the tallies that turn up its treasures, the groceries in
 * its larder, how its fish tanks and terrariums have been kept, and what it has
 * from the pet shop, at home or planted.
 */
export type CribSnapshot = Omit<RunningCrib, "furniture"> & {
  /** The owner first, then everyone else in the order they joined. */
  readonly members: readonly CribMember[];
  readonly plan: BuildPlan;
  /** The furniture standing in the crib, with where it stands, which running it doesn't need. */
  readonly furniture: readonly PlacedFurniture[];
  readonly hooks: readonly StoredHook[];
  readonly boards: Boards;
  readonly sheets: readonly Sheet[];
  readonly keepsakes: readonly StoredKeepsake[];
  readonly plugins: readonly StoredPlugin[];
  /** Who each critter somebody has described is, which its agent is told with every task. */
  readonly briefs: readonly StoredBrief[];
  /** When each critter somebody has given a schedule works. */
  readonly schedules: readonly StoredSchedule[];
  /** What each critter does with its own time, once it or its person has said anything of it. */
  readonly freeWills: readonly StoredFreeWill[];
  /** What each critter remembers from its earlier tasks, once it remembers anything. */
  readonly memories: readonly StoredMemory[];
  readonly chats: readonly StoredChat[];
  /** What each critter last asked another, and the answer. */
  readonly consults: readonly StoredConsult[];
  /** The acorns finished tasks have earned the crib, less what its furniture cost. */
  readonly purse: Purse;
  /** The work done and looked over that turns up the crib's treasures. */
  readonly tallies: Tallies;
  /** How each fish tank and terrarium has been kept, by the piece it keeps. */
  readonly tanks: readonly StoredTank[];
  /** What grows in each aquarium, by the piece. */
  readonly plantings: readonly StoredPlanting[];
};

/** A crib with somebody living in it, which is all the meadow can show. */
export type InhabitedCrib = CribSnapshot & {
  readonly critters: readonly [StoredCritter, ...StoredCritter[]];
};

export const isInhabited = (crib: CribSnapshot): crib is InhabitedCrib => {
  return crib.critters.length > 0;
};

/** The clock as a player sets it; when it was set and kept is the server's to stamp. */
export type ClockSetting = Pick<SharedClock, "minute" | "speed">;

/**
 * Pauses or plays the crib's shared clock. Needs count its minutes, not real
 * time, so pausing changes nothing about them and nothing else needs writing.
 */
export type SetClock = (clock: ClockSetting) => void;

/**
 * A crib open in the meadow, with the writes a player can make to it. Each
 * write comes back through the crib's listeners, for every player at once.
 */
export type OpenCrib = {
  readonly crib: InhabitedCrib;
  readonly setClock: SetClock;
  /** Builds as the signed-in player, saying what the plan was before and after, to undo. */
  readonly editPlan: (action: BuildAction) => Promise<PlanChange>;
  /**
   * Puts `to` back in place of `from`, for undo and redo, only while the
   * stored plan is still `from`; says whether it did.
   */
  readonly restorePlan: (from: BuildPlan, to: BuildPlan) => Promise<boolean>;
  /**
   * Adds a task to the end of a critter's queue, as the signed-in player,
   * asking what `asks` says of its agent and whether it only looks; left out,
   * it's a change for the critter's own agent.
   */
  readonly queueTask: (critterId: string, title: string, asks?: TaskAsks) => Promise<void>;
  /** Takes a task back out of its queue, if no agent has started on it. */
  readonly withdrawTask: (taskId: string) => void;
  /**
   * Tells the agent of work under way something as it works, as the
   * signed-in player; says whether it was left for the agent, which it
   * isn't while an earlier message waits or once the work is over.
   */
  readonly tellTask: (taskId: string, text: string) => Promise<boolean>;
  /** Asks for work under way to stop, as the signed-in player. */
  readonly stopTask: (taskId: string) => void;
  /**
   * Asks for finished work's changes to be taken back, as the signed-in
   * player, which the computer that did the work answers.
   */
  readonly undoTask: (taskId: string) => void;
  /**
   * Looks finished work over as the signed-in player: it stands, or goes back
   * to its critter with `followUp` as the follow-up's title, first in its
   * queue. Someone else may have got there first, which leaves it as they left it.
   */
  readonly reviewTask: (
    taskId: string,
    verdict: ReviewVerdict,
    followUp: string | null,
  ) => Promise<void>;
  /** Buys a new piece of furniture and puts it down, as the signed-in player. */
  readonly placeFurniture: (piece: Omit<PlacedFurniture, "id">) => void;
  /** Moves or turns a piece that stands in the crib, whoever placed it. */
  readonly moveFurniture: (id: string, setting: FurnitureSetting) => void;
  /** Takes a piece away, giving the crib back what it cost. */
  readonly removeFurniture: (id: string) => void;
  /**
   * Orders groceries as the signed-in player, paid for from the crib's
   * acorns as they last saw them, and says what was delivered.
   */
  readonly orderGroceries: (basket: Basket) => Promise<Delivery>;
  /**
   * Sends a critter to a piece to do `errand` there, as the signed-in player,
   * as a life-sim player clicks a television and picks "Watch". It goes once
   * the critter is free, for every player at once.
   */
  readonly sendCritter: (critterId: string, furnitureId: string, errand: Errand) => Promise<void>;
  /**
   * Feeds, mists or cleans the tank `furnitureId` now, as the signed-in
   * player, so it shows well kept again for every player at once.
   */
  readonly keepTank: (furnitureId: string, care: TankCare) => Promise<void>;
  /**
   * Buys `basket` from the pet shop as the signed-in player, paid for from
   * the crib's acorns as they last saw them, all at once or not at all.
   */
  readonly buyPetSupplies: (basket: PetBasket) => Promise<void>;
  /**
   * Plants one of the crib's `plant` in the aquarium `furnitureId`, or takes
   * one out back into the crib's supplies, as the signed-in player.
   */
  readonly plant: (furnitureId: string, plant: AquaticPlantKind) => Promise<void>;
  readonly takeOutPlant: (furnitureId: string, plant: AquaticPlantKind) => Promise<void>;
  /**
   * Brings home a `species` in `coat` called `name` from the pet shop, as the
   * signed-in player, paid for from the crib's acorns as they last saw them.
   */
  readonly adoptPet: (species: PetSpecies, coat: PetCoat, name: string) => Promise<void>;
  /** Calls the pet `petId` `name` from now on, as the signed-in player. */
  readonly renamePet: (petId: string, name: string) => Promise<void>;
  /** Chooses where the crib runs, which only its owner may, and hosting only on a subscription. */
  readonly setHosting: (hosting: CribHosting) => Promise<void>;
  /** Limits how long a task may run, in minutes or `null` for no limit, which only its owner may. */
  readonly setTaskLimit: (minutes: number | null) => Promise<void>;
  /** Chooses whether accepting a pull request's work merges it too, which only its owner may. */
  readonly setMergeOnAccept: (on: boolean) => Promise<void>;
  /**
   * Answers what a critter's agent is waiting on someone to allow, so it can
   * be unblocked from the meadow and not only from the terminal running it.
   */
  readonly answerQuestion: (
    critterId: string,
    questionId: string,
    answer: PermissionAnswer,
  ) => Promise<void>;
  /** Gives every critter's agent a remote MCP server's tools, as the signed-in player. */
  readonly addPlugin: (plugin: Omit<NewPlugin, "id">) => Promise<void>;
  readonly removePlugin: (pluginId: string) => void;
  /**
   * Says who a critter is, as the signed-in player, which only the person
   * whose computer runs it may.
   */
  readonly writeBrief: (critterId: string, brief: NewBrief) => Promise<void>;
  /** Changes when a critter works, as the signed-in player, held to the same person. */
  readonly editSchedule: (critterId: string, edit: ScheduleEdit) => Promise<void>;
  /** Says how many calls a day a critter's agent may make for itself, held to the same person. */
  readonly limitFreeWill: (critterId: string, dailyLimit: number) => Promise<void>;
  /** Has a critter remember this and nothing else, held to the same person. */
  readonly writeMemory: (critterId: string, text: string) => Promise<void>;
};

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
    /** What each critter remembers, which its person can change here and it answers from. */
    readonly memories: Pick<MemoryStore, "read" | "write" | "unfile">;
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
    /** Chooses where the crib runs: on its players' computers, or Cribbit's servers. */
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
    /** Applies one building gesture to the stored plan, as a transaction. */
    editPlan(cribId: string, uid: string, action: BuildAction): Promise<PlanChange>;
    restorePlan(cribId: string, uid: string, from: BuildPlan, to: BuildPlan): Promise<boolean>;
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
