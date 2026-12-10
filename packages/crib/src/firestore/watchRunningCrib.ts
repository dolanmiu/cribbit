import {
  collection,
  doc,
  type DocumentSnapshot,
  type Firestore,
  onSnapshot,
  type QuerySnapshot,
} from "firebase/firestore";

import { cribChildPath, cribPath } from "@cribbit/models";

import type { RunningCrib, StoredCritter } from "../runningCrib";
import {
  cribOf,
  critterOf,
  estimate,
  holderOf,
  runnerOf,
  type StoredCrib,
  taskOf,
} from "./readCrib";

/** Each listener's latest report, until all of them have reported once. */
type CribParts = {
  crib?: Pick<RunningCrib, "name" | "ownerUid" | "hosting" | "clock" | "timeZone">;
  runners?: RunningCrib["runners"];
  critters?: readonly Omit<StoredCritter, "runner">[];
  holders?: ReadonlyMap<string, string>;
  tasks?: RunningCrib["tasks"];
};

/** The whole crib, once every listener has reported. */
const runningCribOf = (cribId: string, parts: CribParts): RunningCrib | null => {
  const { crib, runners, critters, holders, tasks } = parts;

  if (!crib || !runners || !critters || !holders || !tasks) {
    return null;
  }

  return {
    cribId,
    ...crib,
    runners,
    critters: critters.map((critter) => ({ ...critter, runner: holders.get(critter.id) ?? null })),
    tasks,
  };
};

/**
 * Calls back with the crib as a runner needs it whenever any part of it
 * changes, and returns how to stop. Five listeners feed one crib, which is
 * held back until each has reported once, so nobody acts on a crib half-loaded.
 * The documents' shapes come from `@cribbit/models`, and the rules refuse any
 * write that strays from them, so what is read back is trusted to have that
 * shape.
 */
export const watchRunningCrib = (
  db: Firestore,
  cribId: string,
  onChange: (crib: RunningCrib) => void,
  onError: (error: unknown) => void,
): (() => void) => {
  const parts: CribParts = {};
  const report = (part: CribParts) => {
    Object.assign(parts, part);
    const crib = runningCribOf(cribId, parts);

    if (crib !== null) {
      onChange(crib);
    }
  };
  const onCrib = (snapshot: DocumentSnapshot) => {
    const stored = snapshot.data(estimate) as StoredCrib | undefined;

    if (stored === undefined) {
      onError(new Error("This crib no longer exists."));
      return;
    }

    report({ crib: cribOf(stored) });
  };
  const children = (name: "runners" | "critters" | "leases" | "tasks") =>
    collection(db, cribChildPath(cribId, name));
  const listeners = [
    onSnapshot(doc(db, cribPath(cribId)), onCrib, onError),
    onSnapshot(
      children("runners"),
      (snapshot: QuerySnapshot) => report({ runners: snapshot.docs.map(runnerOf) }),
      onError,
    ),
    onSnapshot(
      children("critters"),
      (snapshot: QuerySnapshot) =>
        report({
          critters: snapshot.docs.map(critterOf).sort((a, b) => a.name.localeCompare(b.name)),
        }),
      onError,
    ),
    onSnapshot(
      children("leases"),
      (snapshot: QuerySnapshot) => report({ holders: new Map(snapshot.docs.map(holderOf)) }),
      onError,
    ),
    onSnapshot(
      children("tasks"),
      (snapshot: QuerySnapshot) => report({ tasks: snapshot.docs.map(taskOf) }),
      onError,
    ),
  ];

  return () => listeners.forEach((stop) => stop());
};
