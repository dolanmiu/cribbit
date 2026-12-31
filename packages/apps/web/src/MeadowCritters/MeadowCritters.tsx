import { memo, useEffect, useMemo } from "react";

import {
  bathStageAt,
  type Boards,
  critterNeedsAt,
  minuteAt,
  orderedPieceAt,
  type PetStock,
  type QueuedTask,
  type SharedClock,
  type Sheet,
  type StoredBrief,
  type StoredChat,
  type StoredConsult,
  type StoredCritter,
  type StoredPet,
  type StoredPlanting,
  type StoredTank,
  workToReview,
} from "@punktown/crib";
import type { StoredHook } from "@punktown/crib/firestore";
import {
  cribFloors,
  deskIn,
  furnishedHome,
  type HomePlan,
  isStation,
  type PlacedFurniture,
  type Yard,
} from "@punktown/crib/ground";

import { chattingAt } from "../chats/speech";
import { visitorsAt } from "../consults/consultSpeech";
import { auraOf } from "../critters/needs/aura";
import { critterPlaces } from "../critters/places/critterPlaces";
import { cookingAt } from "../critters/places/kitchenPlaces";
import { tankLooksAt, tankLooksFrom } from "../furniture/tankLooks";
import { HeldStill } from "../FurnitureModel/heldStill";
import { petHaunts } from "../pets/petPlaces";
import { allInView, type FloorsInView, FloorsInViewProvider } from "../TownHouses/floorsInView";
import { usePrefersReducedMotion } from "../usePrefersReducedMotion";
import { useWallClock } from "../useWallClock";
import { BathTime } from "./BathTime/BathTime";
import { BlurAnchors } from "./BlurAnchors/BlurAnchors";
import { BreakSpots } from "./BreakSpots/BreakSpots";
import { Desk } from "./Desk/Desk";
import { Furnishings } from "./Furnishings/Furnishings";
import { MeadowPets } from "./MeadowPets/MeadowPets";
import { OutTray } from "./OutTray/OutTray";
import { PlayTime } from "./PlayTime/PlayTime";
import { SpeechAnchors } from "./SpeechAnchors/SpeechAnchors";
import { Stations } from "./Stations/Stations";
import { TaskBoard } from "./TaskBoard/TaskBoard";
import { useTrips } from "./useTrips";
import { WalkingCritter } from "./WalkingCritter/WalkingCritter";
import type { Whereabout } from "./whereabouts";
import { Woods } from "./Woods/Woods";

type MeadowCrittersProps = {
  readonly critters: readonly StoredCritter[];
  /** The crib's task queue, which fills the board, the desks and the out-tray. */
  readonly tasks: readonly QueuedTask[];
  /** What's built: the walls they walk around, and the land they walk on. */
  readonly built: HomePlan;
  /** Where the household's own things are, desks and all. */
  readonly yard: Yard;
  /** The shared clock, which says which needs the critters are away seeing to. */
  readonly clock: SharedClock;
  /** The furniture standing in the crib, which they use and walk round. */
  readonly furniture: readonly PlacedFurniture[];
  /** What agents have wired the furniture's hooks up to show. */
  readonly hooks: readonly StoredHook[];
  /** The kanban boards agents keep, which their pieces show. */
  readonly boards: Boards;
  /** The sheets agents keep, whose diagrams whiteboards show. */
  readonly sheets: readonly Sheet[];
  /** How each fish tank and terrarium has been kept, which they show. */
  readonly tanks: readonly StoredTank[];
  /** What grows in each aquarium, which they show. */
  readonly plantings: readonly StoredPlanting[];
  /** A piece picked up in Buy mode, drawn in hand rather than where it stood. */
  readonly lifted: string | null;
  /** What clicking a piece does in this mode, if anything: see `Furnishings`. */
  readonly onPiece: ((piece: PlacedFurniture) => void) | null;
  /** What clicking a critter does in this mode, if anything: in Live, it opens its card. */
  readonly onCritter: ((critterId: string) => void) | null;
  /** Who each critter is, which says which kind of workstation it sits at; computers if left out. */
  readonly briefs?: readonly StoredBrief[];
  /** The piece whose card is open. */
  readonly chosen: string | null;
  /** The chats critters' agents are having, which bring them to the bench. */
  readonly chats: readonly StoredChat[];
  /** What critters are asking each other, which brings whoever's asked to its desk; none if left out. */
  readonly consults?: readonly StoredConsult[];
  /** Each speech bubble showing, by the critter it's over, which this keeps over its head. */
  readonly bubbles: ReadonlyMap<string, HTMLElement>;
  /** Where every critter has got to, which this keeps up to date; its own if left out. */
  readonly whereabouts?: Map<string, Whereabout>;
  /** The blur ready over each critter, which this shows over one in the shower or the bath. */
  readonly blurs?: ReadonlyMap<string, HTMLElement>;
  /** Told who is using which piece whenever that changes, for the piece's card to say. */
  readonly onUsers?: (users: PieceUsers) => void;
  /** The crib's cats and dogs, who go about the home on their own. */
  readonly pets?: readonly StoredPet[];
  /** What the crib has in for its pets: their food and toys. */
  readonly petStock?: PetStock;
  /** What clicking a pet does in this mode, if anything: in Live, it opens its card. */
  readonly onPet?: ((petId: string) => void) | null;
  /** What's on a floor that can be seen, as houses open and shut; all of it if left out. */
  readonly inView?: FloorsInView;
};

/** Nobody described yet, so every critter works at a computer. */
const noBriefs: readonly StoredBrief[] = [];

/** Nobody asking anybody anything. */
const noConsults: readonly StoredConsult[] = [];

/** No pets, nor anything for them, in a crib that has none yet. */
const noPets: readonly StoredPet[] = [];
const noPetStock: PetStock = {};

/** Whether a task waits for its critter to start it, rather than for its team to hand its parts in. */
const isYetToStart = ({ state, session }: QueuedTask): boolean =>
  state === "queued" && session === null;

/** The critters using each piece now, by the piece's id. */
export type PieceUsers = ReadonlyMap<string, readonly string[]>;

/** Who's using what, from the [piece, critter] pairs written out as JSON. */
const usersFrom = (pairs: string): PieceUsers =>
  (JSON.parse(pairs) as [string, string][]).reduce(
    (users, [furnitureId, critterId]) =>
      users.set(furnitureId, [...(users.get(furnitureId) ?? []), critterId]),
    new Map<string, string[]>(),
  );

/** No blurs, where nothing on the page has any to show. */
const noBlurs: ReadonlyMap<string, HTMLElement> = new Map();

/** How often the critters are looked at again, to see if a break has begun or it's time to wander. */
const lookAgainMs = 1000;

/**
 * The household out in the meadow, each critter with a desk, the board of
 * waiting tasks and the out-tray of finished ones, wherever there's land for
 * them (`Yard`), and the furniture it has to use. Where a critter goes follows from its status, its
 * needs, the furniture and the clock (`critterPlaces`): it works at its desk,
 * goes to use each of its agent's tools where its runner sends it (the
 * calendar, or the yard's letterbox), comes to you when it needs you, brings you its finished work to look over once it's done, and otherwise
 * wanders the garden. A critter off seeing to a need
 * goes to a piece for that need, or the need's own spot, unless it needs you.
 * A critter whose agent is chatting with another's meets it at the bench, if
 * it has nothing else to do, with what's said over their heads (`SpeechAnchors`).
 * One whose agent asks another's something walks over to its desk to do it.
 * A critter washing goes to the shower or the bath, the towel rail and the
 * basin, with suds and steam about it (`BathTime`) and a blur over it while
 * it's in the water (`BlurAnchors`); a grubby one trails stink, and a clean
 * one sparkles.
 * The crib's cats and dogs go about the home among them (`MeadowPets`).
 * The furniture is drawn here, since it shows who is using it. When a task begins or
 * ends it calls at the board or the tray on the way (`useTrips`). So every
 * player sees the same meadow, and nothing is written as a critter walks.
 */
export const MeadowCritters = memo(
  ({
    critters,
    tasks,
    built,
    yard,
    clock,
    furniture,
    hooks,
    boards,
    sheets,
    tanks,
    plantings,
    lifted,
    onPiece,
    onCritter,
    chosen,
    briefs = noBriefs,
    chats,
    consults = noConsults,
    bubbles,
    blurs = noBlurs,
    onUsers,
    pets = noPets,
    petStock = noPetStock,
    onPet = null,
    whereabouts: kept,
    inView = allInView,
  }: MeadowCrittersProps) => {
    const { town } = built;
    const floors = useMemo(() => cribFloors(built, furniture, yard), [built, furniture, yard]);
    // A piece in hand in Buy mode isn't anywhere to sit until it's put down, though the stairs still go round where it was.
    const home = useMemo(
      () =>
        furnishedHome(
          furniture.filter(({ id }) => id !== lifted),
          built,
          floors.stairs,
        ),
      [furniture, lifted, built, floors],
    );
    const haunts = useMemo(() => petHaunts(home, floors.blockers[0], town), [home, floors, town]);
    const still = usePrefersReducedMotion();
    const nowMs = useWallClock(lookAgainMs);
    const minute = minuteAt(clock, nowMs);
    const chatting = chattingAt(chats, nowMs);
    const visitors = visitorsAt(consults, critters, nowMs);
    const needs = critters.map((critter) => critterNeedsAt(critter, minute));
    const places = critterPlaces(
      critters.map((critter, slot) => ({
        ...critter,
        tending: needs[slot].tending,
        cooking: cookingAt(critter.meal, minute),
        bathing: bathStageAt(needs[slot], critter.order, minute),
        sentTo: orderedPieceAt(critter.order, minute),
        chatting: chatting.has(critter.id),
        visitor: visitors.get(critter.id) ?? null,
        toLookOver: workToReview(tasks, critter.id).length > 0,
      })),
      yard,
      still ? 0 : nowMs,
      home,
    );
    // A television is in use by whoever watches it, from wherever they sit.
    const pieceUses = places.flatMap(({ id, furnitureId, watching }) =>
      [furnitureId, watching ?? null].flatMap((piece) => (piece === null ? [] : [[piece, id]])),
    );
    const inUse = pieceUses.map(([piece]) => piece);
    // Told only when someone changes piece, as a key, not every time the clock ticks.
    const usersKey = JSON.stringify(pieceUses.sort());

    useEffect(() => onUsers?.(usersFrom(usersKey)), [onUsers, usersKey]);
    // Kept the same set while nobody changes piece, so the furniture isn't redrawn every second.
    const inUseKey = [...inUse].sort().join(" ");
    const busyFurniture = useMemo(
      () => new Set(inUseKey === "" ? [] : inUseKey.split(" ")),
      [inUseKey],
    );
    // Kept the same while no tank looks any different, for the same reason.
    const tankKey = tankLooksAt(furniture, tanks, plantings, minute);
    const tankLooks = useMemo(() => tankLooksFrom(tankKey), [tankKey]);
    const busy = new Set(
      critters.flatMap(({ errand }, slot) => {
        const yard = places[slot].place === "station" ? (errand?.yard ?? null) : null;

        return yard !== null && isStation(yard) ? [yard] : [];
      }),
    );
    const trips = useTrips(tasks);
    const whereabouts = useMemo(() => kept ?? new Map<string, Whereabout>(), [kept]);
    const count = (keep: (task: QueuedTask) => boolean): number => tasks.filter(keep).length;

    return (
      <FloorsInViewProvider value={inView}>
        <group name="critters">
          <HeldStill value={still}>
            <Furnishings
              busy={busyFurniture}
              furniture={furniture}
              hooks={hooks}
              boards={boards}
              sheets={sheets}
              tanks={tankLooks}
              lifted={lifted}
              onPiece={onPiece}
              chosen={chosen}
            />
          </HeldStill>
          <Woods trees={yard.trees} />
          <BreakSpots breaks={yard.breaks} still={still} />
          <Stations busy={busy} stations={yard.stations} />
          {yard.taskBoard !== null && (
            <TaskBoard cards={count(isYetToStart)} place={yard.taskBoard} />
          )}
          {yard.outTray !== null && (
            <OutTray
              finished={count(({ state }) => state === "done" || state === "failed")}
              place={yard.outTray}
            />
          )}
          {critters.map((critter, slot) => (
            <Desk
              key={`desk ${slot}`}
              place={deskIn(yard, slot)}
              slot={slot}
              workstation={
                briefs.find(({ critterId }) => critterId === critter.id)?.workstation ?? "computer"
              }
              waiting={count((task) => task.critterId === critter.id && isYetToStart(task))}
            />
          ))}
          {critters.map((critter, slot) => (
            <WalkingCritter
              aura={auraOf(needs[slot])}
              floors={floors}
              key={critter.id}
              onChoose={onCritter}
              placed={places[slot]}
              slot={slot}
              species={critter.species}
              still={still}
              town={town}
              trip={trips.get(critter.id) ?? null}
              whereabouts={whereabouts}
              yard={yard}
            />
          ))}
          <MeadowPets
            floors={floors}
            haunts={haunts}
            minute={minute}
            onPet={onPet}
            petStock={petStock}
            pets={pets}
            still={still}
            town={town}
          />
          <BathTime critters={critters} places={places} still={still} whereabouts={whereabouts} />
          <PlayTime places={places} still={still} town={town} whereabouts={whereabouts} />
          <SpeechAnchors bubbles={bubbles} critters={critters} whereabouts={whereabouts} />
          <BlurAnchors
            blurs={blurs}
            critters={critters}
            places={places}
            whereabouts={whereabouts}
          />
        </group>
      </FloorsInViewProvider>
    );
  },
);
