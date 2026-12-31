import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import {
  doc,
  type DocumentData,
  type FieldValue,
  serverTimestamp,
  setDoc,
  Timestamp,
} from "firebase/firestore";

import {
  cribChildPath,
  cribPath,
  invitePath,
  type MemberRole,
  type NeedLevels,
  olderTaskDefaults,
  type PurseChangeKind,
} from "@punktown/models";

import { ownerUid, playerUid } from "./rulesTestEnvironment";

export const cribId = "crib-1";
export const inviteCode = "invite-1";

/** A moment a day either side of now, for documents seeded past the rules. */
export const yesterday = Timestamp.fromMillis(Date.now() - 86_400_000);
export const tomorrow = Timestamp.fromMillis(Date.now() + 86_400_000);

/** A moment `seconds` ago, for a runner that beat that long ago. */
export const secondsAgo = (seconds: number): Timestamp => {
  return Timestamp.fromMillis(Date.now() - seconds * 1000);
};

export const newCrib = (founder: string): DocumentData => {
  return {
    name: "Mossbell",
    ownerUid: founder,
    createdAt: serverTimestamp(),
    hosting: "local",
    clock: { minute: 580, speed: "play", setAt: serverTimestamp(), keptAt: serverTimestamp() },
    timeZone: "Europe/London",
    taskLimitMinutes: null,
    mergeOnAccept: false,
  };
};

export const newMembership = (
  uid: string,
  role: MemberRole,
  invite: string | null = null,
): DocumentData => {
  return { uid, role, displayName: "Pip", photoUrl: null, joinedAt: serverTimestamp(), invite };
};

export const newInvite = (expiresAt: Timestamp = tomorrow): DocumentData => {
  return {
    cribId,
    cribName: "Mossbell",
    createdBy: ownerUid,
    createdByName: "Owner",
    createdAt: serverTimestamp(),
    expiresAt,
  };
};

const levels: NeedLevels = {
  hunger: 64,
  energy: 41,
  fun: 72,
  social: 58,
  hygiene: 80,
  comfort: 66,
};

export const newCritter = (): DocumentData => {
  return {
    name: "Pip",
    species: "frog",
    home: null,
    status: "working",
    activity: "reading",
    question: null,
    workingAt: null,
    errand: null,
    quietSince: null,
    position: { x: 1.5, z: 4 },
    needs: { levels, tending: null, minute: 580 },
    createdAt: serverTimestamp(),
  };
};

export const newRunner = (uid: string): DocumentData => {
  return {
    uid,
    displayName: "Pip",
    kind: "browser",
    home: null,
    capacity: 4,
    startedAt: serverTimestamp(),
    heartbeatAt: serverTimestamp(),
  };
};

/** A runner as it stands, last beating `beatSecondsAgo` seconds ago. */
export const runningRunner = (uid: string, beatSecondsAgo = 0): DocumentData => {
  return { ...newRunner(uid), startedAt: yesterday, heartbeatAt: secondsAgo(beatSecondsAgo) };
};

/** A document as it was stored before critters and runners had homes. */
export const withoutHome = (data: DocumentData): DocumentData => {
  return Object.fromEntries(Object.entries(data).filter(([key]) => key !== "home"));
};

export const newLease = (runner: string, uid: string): DocumentData => {
  return { runner, uid, since: serverTimestamp() };
};

/** A piece of furniture as a player puts it down. */
export const newPiece = (placedBy: string, kind = "armchair"): DocumentData => {
  return { kind, at: { x: 1, z: 3 }, rotation: 0, placedBy, placedAt: serverTimestamp() };
};

/** A task as a player queues it for Pip. */
export const newTask = (createdBy: string, more: DocumentData = {}): DocumentData => {
  return {
    critterId: "pip",
    title: "Tidy the auth flow",
    state: "queued",
    order: 1.5,
    createdBy,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...olderTaskDefaults,
    ...more,
  };
};

/** A task as it stands, in `state`, queued yesterday by the player. */
export const storedTask = (state: string, more: DocumentData = {}): DocumentData => {
  return {
    ...newTask(playerUid),
    state,
    createdAt: yesterday,
    updatedAt: yesterday,
    ...more,
  };
};

/** A task as it was stored before reviews existed, and so before agents could queue work. */
export const withoutReviews = (data: DocumentData): DocumentData => {
  return Object.fromEntries(
    Object.entries(data).filter(
      ([key]) => !(Object.keys(olderTaskDefaults) as string[]).includes(key),
    ),
  );
};

/** The purse as a write leaves it, holding `acorns` after `kind` with `id`. */
export const pursed = (
  changedBy: string,
  acorns: number | FieldValue,
  kind: PurseChangeKind,
  id: string,
): DocumentData => {
  return { acorns, change: { kind, id }, changedBy, changedAt: serverTimestamp() };
};

/** Writes documents as they would stand, with the rules out of the way. */
export const seed = async (
  environment: RulesTestEnvironment,
  documents: Readonly<Record<string, DocumentData>>,
): Promise<void> => {
  await environment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();

    for (const [path, data] of Object.entries(documents)) {
      await setDoc(doc(db, path), data);
    }
  });
};

/** A crib that already has its owner and one invited player. */
export const seedCrib = async (environment: RulesTestEnvironment): Promise<void> => {
  const stamped = (data: DocumentData): DocumentData => ({ ...data, joinedAt: yesterday });

  await seed(environment, {
    [cribPath(cribId)]: {
      ...newCrib(ownerUid),
      createdAt: yesterday,
      clock: { minute: 580, speed: "play", setAt: yesterday, keptAt: yesterday },
    },
    [cribChildPath(cribId, "members", ownerUid)]: stamped(newMembership(ownerUid, "owner")),
    [cribChildPath(cribId, "members", playerUid)]: stamped(
      newMembership(playerUid, "player", inviteCode),
    ),
    [invitePath(inviteCode)]: { ...newInvite(), createdAt: yesterday },
  });
};
