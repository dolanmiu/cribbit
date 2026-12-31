import { type FieldValue, serverTimestamp, type WithFieldValue } from "firebase/firestore";

import { ownTimeZone } from "@punktown/crib";
import { bareHome } from "@punktown/crib/ground";
import {
  type CribDocument,
  type CritterDocument,
  type MemberDocument,
  olderTaskDefaults,
  type PlanDocument,
  type TaskDocument,
  type TaskState,
} from "@punktown/models";

import type { Account } from "../../account/account";
import type { Critter } from "../../critters/critter";
import { sampleCritters } from "../../critters/sampleCritters";
import { openingMinute } from "../../meadowLife/meadowLife";

/** Every document a new crib starts with, ready to write in one batch. */
export type Founding = {
  readonly crib: WithFieldValue<CribDocument>;
  readonly membership: WithFieldValue<MemberDocument>;
  readonly plan: WithFieldValue<PlanDocument>;
  readonly critters: Readonly<Record<string, WithFieldValue<CritterDocument>>>;
  readonly tasks: Readonly<Record<string, WithFieldValue<TaskDocument>>>;
};

/** The name a new crib takes, which is also the meadow the tray is titled with. */
export const foundingName = "Mossbell Meadow";

/** Where the nth sample critter is when the crib is founded: in a loose line across the meadow. */
const startingSpot = (index: number): { x: number; z: number } => {
  return { x: -1.5 + index * 2, z: 3 + index * 2 };
};

const taskStates: Readonly<Record<Critter["status"], TaskState>> = {
  working: "active",
  blocked: "blocked",
  complete: "done",
};

/**
 * What the sample household's finished work says it did, so a new crib has
 * something to look over from the start: Bramble brings its test sweep to
 * whoever opens the meadow, as a real agent's critter would.
 */
const sampleReports: Readonly<Partial<Record<string, string>>> = {
  bramble:
    "Ran the whole test suite twice over. Two tests failed now and then on a slow clock, so I " +
    "gave them a fixed one. Everything passes now, and nothing else changed.",
};

const critterDocument = (
  critter: Critter,
  index: number,
  stamp: FieldValue,
): WithFieldValue<CritterDocument> => {
  return {
    name: critter.name,
    species: critter.species,
    home: null,
    status: critter.status,
    activity: null,
    question: null,
    workingAt: null,
    errand: null,
    quietSince: null,
    position: startingSpot(index),
    needs: { ...critter.needs, minute: openingMinute },
    createdAt: stamp,
  };
};

/**
 * A new crib for `account`: its owner's membership, open sea to build on, and the
 * sample household with each critter's task queued, and Bramble's finished
 * work to look over, all stamped by the server.
 * The household is sample data until real agents move in, and the tray says so.
 */
export const foundCrib = (account: Account): Founding => {
  const stamp = serverTimestamp();

  return {
    crib: {
      name: foundingName,
      ownerUid: account.uid,
      createdAt: stamp,
      hosting: "local",
      clock: { minute: openingMinute, speed: "play", setAt: stamp, keptAt: stamp },
      timeZone: ownTimeZone(),
      taskLimitMinutes: null,
      mergeOnAccept: false,
    },
    membership: {
      uid: account.uid,
      role: "owner",
      displayName: account.displayName,
      photoUrl: account.photoUrl,
      joinedAt: stamp,
      invite: null,
    },
    plan: { ...bareHome.town, ...bareHome.drawn, updatedBy: account.uid, updatedAt: stamp },
    critters: Object.fromEntries(
      sampleCritters.map((critter, index) => [critter.id, critterDocument(critter, index, stamp)]),
    ),
    tasks: Object.fromEntries(
      sampleCritters.map((critter, order) => [
        `${critter.id}-first-task`,
        {
          critterId: critter.id,
          title: critter.task,
          state: taskStates[critter.status],
          order,
          createdBy: account.uid,
          createdAt: stamp,
          updatedAt: stamp,
          ...olderTaskDefaults,
          report: sampleReports[critter.id] ?? null,
        },
      ]),
    ),
  };
};
