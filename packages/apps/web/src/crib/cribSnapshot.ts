import type { TaskAsks } from "@punktown/core/ui/critters/TaskForm";
import type {
  Basket,
  Boards,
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
  StoredHire,
  StoredMemory,
  StoredPlanting,
  StoredSchedule,
  StoredTank,
  StoredView,
  StoredViewReading,
  Tallies,
  TankCare,
} from "@punktown/crib";
import type {
  Delivery,
  NewBrief,
  NewPlugin,
  Purse,
  StoredHook,
  StoredKeepsake,
  StoredPlugin,
} from "@punktown/crib/firestore";
import type { FurnitureSetting, HomePlan, PlacedFurniture } from "@punktown/crib/ground";
import type {
  AquaticPlantKind,
  CribHosting,
  Errand,
  PermissionAnswer,
  PetCoat,
  PetSpecies,
  ReviewVerdict,
} from "@punktown/models";

import type { HomeAction } from "../building/homeAction";
import type { HomeChange } from "../building/homeChange";
import type { CribMember } from "./cribMember";

/**
 * Everything the meadow shows of a crib, as its listeners last reported it:
 * the crib as every runner sees it, plus the town and furniture it draws,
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
  /** The land, houses and paths the household has built. */
  readonly home: HomePlan;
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
  /** What pieces show from the crib's plugins, such as a week of a calendar. */
  readonly views: readonly StoredView[];
  /** What each critter last asked another, and the answer. */
  readonly consults: readonly StoredConsult[];
  /** Who works for whom, and every offer of a job that's waiting or was turned down. */
  readonly hires: readonly StoredHire[];
  /** The acorns finished tasks have earned the crib, less what its furniture cost. */
  readonly purse: Purse;
  /** The work done and looked over that turns up the crib's treasures. */
  readonly tallies: Tallies;
  /** How each fish tank and terrarium has been kept, by the piece it keeps. */
  readonly tanks: readonly StoredTank[];
  /** What grows in each aquarium, by the piece. */
  readonly plantings: readonly StoredPlanting[];
};

/** What the signed-in player can do with what a piece shows from a service. */
export type PieceViews = {
  /** Follows what a piece's view last read, while somebody has it open. Returns a stop. */
  readonly follow: (
    furnitureId: string,
    onChange: (reading: StoredViewReading | null) => void,
  ) => () => void;
  /**
   * Asks the computer that reads `view` for an older page of its chat, or with
   * `null` to read it again now, and waits for it.
   */
  readonly ask: (view: StoredView, older: string | null) => Promise<string | null>;
  /** Takes a view down for everyone, leaving the piece as it was before it had one. */
  readonly takeDown: (view: StoredView) => Promise<void>;
};

/** What the signed-in player can do about who works for whom. */
export type CritterHires = {
  /**
   * Suggests `hired` does `job` for `manager`, in place of any earlier offer
   * between them. Both their agents are asked, so it settles nothing itself.
   */
  readonly offer: (manager: string, hired: string, job: string) => Promise<void>;
  /** Has `hired` not work for `manager` any more, or takes back an offer of it. */
  readonly end: (manager: string, hired: string) => void;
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
  /** Builds as the signed-in player, saying what it changed, to undo. */
  readonly editPlan: (action: HomeAction) => Promise<HomeChange>;
  /**
   * Makes a change to the stored plan, for undo and redo, wherever nobody has
   * built since; says whether any of it was made.
   */
  readonly restorePlan: (change: HomeChange) => Promise<boolean>;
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
  readonly views: PieceViews;
  readonly hires: CritterHires;
};
