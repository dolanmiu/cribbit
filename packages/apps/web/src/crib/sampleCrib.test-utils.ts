import { useState } from "react";

import {
  basketCost,
  basketLines,
  countOf,
  emptyLarder,
  emptyStock,
  firstOrder,
  minuteAt,
  nextOrder,
  ownTimeZone,
  petBasketCost,
  type PetStock,
  plantingOf,
  startingTallies,
  type StoredCritter,
  type StoredRunner,
  tankOf,
} from "@punktown/crib";
import { startingPurse } from "@punktown/crib/firestore";
import { island } from "@punktown/crib/testing/sampleTown";
import {
  type AquaticPlantKind,
  olderTaskDefaults,
  petPrices,
  petSupplyKinds,
} from "@punktown/models";

import { pip } from "../account/fakeAccounts.test-utils";
import { sampleCritters } from "../critters/sampleCritters";
import { openingMinute } from "../meadowLife/meadowLife";
import type { ClockSetting, CribSnapshot, InhabitedCrib, OpenCrib } from "./cribSnapshot";
import { withOffer, withoutHire } from "./sampleHires.test-utils";

/** A runner in the sample crib, beating just now unless told otherwise. */
export const sampleRunner = (overrides: Partial<StoredRunner> = {}): StoredRunner => {
  return {
    id: "runner-1",
    uid: pip.uid,
    displayName: pip.displayName,
    kind: "browser",
    home: null,
    capacity: 8,
    startedAtMs: Date.now(),
    heartbeatAtMs: Date.now(),
    ...overrides,
  };
};

/** The sample household as a stored local crib owned by Pip, its clock set just now. */
export const sampleCrib = (): InhabitedCrib => {
  const [first, ...rest] = sampleCritters.map((critter) => ({
    id: critter.id,
    name: critter.name,
    species: critter.species,
    home: null,
    status: critter.status,
    activity: null,
    question: null,
    workingAt: null,
    errand: null,
    quietSinceMs: null,
    needs: { ...critter.needs, minute: openingMinute },
    runner: null,
    meal: null,
    order: null,
  }));

  return {
    cribId: "crib-1",
    name: "Mossbell Meadow",
    ownerUid: pip.uid,
    hosting: "local",
    clock: { minute: openingMinute, speed: "play", setAtMs: Date.now(), keptAtMs: Date.now() },
    timeZone: ownTimeZone(),
    taskLimitMinutes: null,
    mergeOnAccept: false,
    runners: [],
    critters: [first, ...rest],
    tasks: sampleCritters.map((critter, order) => ({
      id: `${critter.id}-task`,
      critterId: critter.id,
      title: critter.task,
      state: critter.status === "complete" ? "done" : "active",
      order,
      updatedAtMs: Date.now(),
      ...olderTaskDefaults,
    })),
    home: island,
    furniture: [],
    hooks: [],
    keepsakes: [],
    tanks: [],
    petStock: emptyStock,
    plantings: [],
    pets: [],
    plugins: [],
    briefs: [],
    schedules: [],
    freeWills: [],
    memories: [],
    views: [],
    boards: { layouts: [], cards: [] },
    sheets: [],
    chats: [],
    consults: [],
    hires: [],
    purse: startingPurse,
    tallies: startingTallies,
    larder: emptyLarder,
    members: [
      {
        uid: pip.uid,
        role: "owner",
        displayName: pip.displayName,
        photoUrl: pip.photoUrl,
        joinedAtMs: 1_000,
      },
    ],
  };
};

/** Applies a clock write straight back to the crib, as Firestore's listener would. */
export const applyClock = <Crib extends CribSnapshot>(crib: Crib, clock: ClockSetting): Crib => {
  return { ...crib, clock: { ...clock, setAtMs: Date.now(), keptAtMs: Date.now() } };
};

/** `stock` with `by` of each added `times` over, leaving out what comes to none. */
const movedStock = (stock: PetStock, by: PetStock, times: number): PetStock => {
  return Object.fromEntries(
    petSupplyKinds.flatMap((kind) => {
      const count = (stock[kind] ?? 0) + (by[kind] ?? 0) * times;

      return count > 0 ? [[kind, count]] : [];
    }),
  );
};

/** One `plant` moved from the crib's supplies into the tank `furnitureId`, or out at `by` -1. */
const movePlant = <Crib extends CribSnapshot>(
  crib: Crib,
  furnitureId: string,
  plant: AquaticPlantKind,
  by: 1 | -1,
): Crib => {
  const plants = plantingOf(crib.plantings, furnitureId)?.plants ?? {};

  return {
    ...crib,
    petStock: movedStock(crib.petStock, { [plant]: 1 }, -by),
    plantings: [
      ...crib.plantings.filter((planting) => planting.furnitureId !== furnitureId),
      { furnitureId, plants: movedStock(plants, { [plant]: 1 }, by) },
    ],
  };
};

/**
 * The crib as a runner that never leaves would keep it: its clock is always
 * just kept, so it never stops, however long a test runs it.
 */
const keptRunning = <Crib extends CribSnapshot>(crib: Crib): Crib => {
  return { ...crib, clock: { ...crib.clock, keptAtMs: Number.POSITIVE_INFINITY } };
};

/**
 * A sample crib held in state, whose clock and task writes land at once. It
 * stands for a crib this tab is running, so its clock is kept running unless
 * `kept` is false, when it stops as a crib nobody runs does.
 */
export const useSampleCrib = (
  kept = true,
): Omit<
  OpenCrib,
  "editPlan" | "restorePlan" | "placeFurniture" | "moveFurniture" | "removeFurniture"
> => {
  const keep = kept ? keptRunning<InhabitedCrib> : (crib: InhabitedCrib) => crib;
  const [crib, setCrib] = useState(() => keep(sampleCrib()));

  return {
    crib,
    // Nothing's read in a sample crib unless a test has it.
    views: { follow: () => () => {}, ask: async () => null, takeDown: async () => {} },
    hires: {
      offer: async (...offer) =>
        setCrib((current) => ({ ...current, hires: withOffer(current.hires, ...offer) })),
      end: (...pair) =>
        setCrib((current) => ({ ...current, hires: withoutHire(current.hires, ...pair) })),
    },
    setClock: (clock) => setCrib((current) => keep(applyClock(current, clock))),
    setHosting: async (hosting) => setCrib((current) => ({ ...current, hosting })),
    setTaskLimit: async (taskLimitMinutes) =>
      setCrib((current) => ({ ...current, taskLimitMinutes })),
    setMergeOnAccept: async (mergeOnAccept) =>
      setCrib((current) => ({ ...current, mergeOnAccept })),
    queueTask: async (critterId, title) => {
      setCrib((current) => ({
        ...current,
        tasks: [
          ...current.tasks,
          {
            id: `queued-${current.tasks.length}`,
            critterId,
            title,
            state: "queued",
            order: nextOrder(current, critterId),
            updatedAtMs: Date.now(),
            ...olderTaskDefaults,
          },
        ],
      }));
    },
    reviewTask: async (taskId, verdict, followUp) =>
      setCrib((current) => {
        const critterId = current.tasks.find(({ id }) => id === taskId)?.critterId ?? null;
        const reviewed = current.tasks.map((task) =>
          task.id === taskId
            ? { ...task, review: { verdict, by: pip.uid, atMs: Date.now() } }
            : task,
        );

        return {
          ...current,
          tasks:
            followUp === null || critterId === null
              ? reviewed
              : [
                  ...reviewed,
                  {
                    id: `follow-up-${current.tasks.length}`,
                    critterId,
                    title: followUp,
                    state: "queued" as const,
                    order: firstOrder(current, critterId),
                    updatedAtMs: Date.now(),
                    ...olderTaskDefaults,
                    followUpOf: taskId,
                  },
                ],
        };
      }),
    // Waiting for the critter's runner to set it off, as a sent critter waits until it's free.
    sendCritter: async (critterId, furnitureId, errand) =>
      setCrib((current) => {
        const sent = (critter: StoredCritter): StoredCritter =>
          critter.id === critterId
            ? { ...critter, order: { furnitureId, errand, startedAt: null, minutes: null } }
            : critter;
        const [first, ...rest] = current.critters;

        return { ...current, critters: [sent(first), ...rest.map(sent)] };
      }),
    // Kept at the clock's minute, as the meadow reads it, whatever was kept before.
    keepTank: async (furnitureId, care) =>
      setCrib((current) => {
        const minute = minuteAt(current.clock, Date.now());
        const known = tankOf(current.tanks, furnitureId) ?? {
          furnitureId,
          tendedAt: minute,
          cleanedAt: minute,
        };
        const kept = {
          ...known,
          ...(care === "tend" ? { tendedAt: minute } : { cleanedAt: minute }),
        };

        return {
          ...current,
          tanks: [...current.tanks.filter((tank) => tank.furnitureId !== furnitureId), kept],
        };
      }),
    // Brought home whole and at once, as the rules let a basket through with the acorns to pay.
    buyPetSupplies: async (basket) =>
      setCrib((current) => ({
        ...current,
        petStock: movedStock(current.petStock, basket, 1),
        purse: { acorns: current.purse.acorns - petBasketCost(basket), stored: true },
      })),
    plant: async (furnitureId, plant) =>
      setCrib((current) => movePlant(current, furnitureId, plant, 1)),
    takeOutPlant: async (furnitureId, plant) =>
      setCrib((current) => movePlant(current, furnitureId, plant, -1)),
    // Home at once and fed, as the rules let an adoption through with the acorns to pay.
    adoptPet: async (species, coat, name) =>
      setCrib((current) => {
        const minute = minuteAt(current.clock, Date.now());

        return {
          ...current,
          pets: [
            ...current.pets,
            {
              id: `pet-${current.pets.length + 1}`,
              name,
              species,
              coat,
              adoptedAt: minute,
              fedAt: minute,
              ate: null,
            },
          ],
          purse: { acorns: current.purse.acorns - petPrices[species], stored: true },
        };
      }),
    renamePet: async (petId, name) =>
      setCrib((current) => ({
        ...current,
        pets: current.pets.map((pet) => (pet.id === petId ? { ...pet, name } : pet)),
      })),
    // Delivered whole and at once, as the rules let an order through with the acorns to pay.
    orderGroceries: async (basket) => {
      setCrib((current) => ({
        ...current,
        larder: Object.fromEntries(
          basketLines({ ...current.larder, ...basket }).map(({ kind }) => [
            kind,
            countOf(current.larder, kind) + (basket[kind] ?? 0),
          ]),
        ),
        purse: { acorns: current.purse.acorns - basketCost(basket), stored: true },
      }));

      return { delivered: basket, refused: null };
    },
    withdrawTask: (taskId) =>
      setCrib((current) => ({
        ...current,
        tasks: current.tasks.filter(({ id, state }) => id !== taskId || state !== "queued"),
      })),
    // Nobody runs the sample's critters, so a message is heard at once.
    tellTask: async (taskId) => crib.tasks.some(({ id }) => id === taskId),
    // Nobody runs the sample's critters, so nothing answers.
    undoTask: (taskId) =>
      setCrib((current) => ({
        ...current,
        tasks: current.tasks.map((task) =>
          task.id === taskId
            ? { ...task, undo: { by: "sample", atMs: Date.now(), said: null } }
            : task,
        ),
      })),
    stopTask: (taskId) =>
      setCrib((current) => ({
        ...current,
        tasks: current.tasks.map((task) =>
          task.id === taskId ? { ...task, stop: { by: "sample", atMs: Date.now() } } : task,
        ),
      })),
    addPlugin: async (plugin) =>
      setCrib((current) => ({
        ...current,
        plugins: [
          ...current.plugins,
          { ...plugin, id: `plugin-${current.plugins.length}`, addedAtMs: Date.now() },
        ],
      })),
    removePlugin: (pluginId) =>
      setCrib((current) => ({
        ...current,
        plugins: current.plugins.filter(({ id }) => id !== pluginId),
      })),
    writeBrief: async (critterId, brief) =>
      setCrib((current) => ({
        ...current,
        briefs: [
          ...current.briefs.filter((each) => each.critterId !== critterId),
          { ...brief, critterId, writtenBy: pip.uid },
        ],
      })),
    editSchedule: async () => {},
    limitFreeWill: async () => {},
    writeMemory: async () => {},
    answerQuestion: async (critterId, questionId, answer) =>
      setCrib((current) => {
        const answered = (critter: StoredCritter): StoredCritter =>
          critter.id === critterId && critter.question?.id === questionId
            ? { ...critter, question: { ...critter.question, answer } }
            : critter;
        const [first, ...rest] = current.critters;

        return { ...current, critters: [answered(first), ...rest.map(answered)] };
      }),
  };
};
