import {
  collection,
  doc,
  type DocumentSnapshot,
  type Firestore,
  onSnapshot,
  type QuerySnapshot,
} from "firebase/firestore";

import { cribChildPath, cribPath } from "@punktown/models";

import type { StoredMeal } from "../food/meal";
import type { StoredOrder } from "../orders/order";
import type { RunningCrib, StoredCritter } from "../runningCrib";
import { hiresOf } from "./hireStore";
import { petsOf, stockFrom, suppliesRef } from "./petStore";
import {
  cribOf,
  critterOf,
  estimate,
  holderOf,
  larderOf,
  mealOf,
  orderOf,
  pieceOf,
  runnerOf,
  type StoredCrib,
  taskOf,
} from "./readCrib";

/** Each listener's latest report, until all of them have reported once. */
type CribParts = {
  crib?: ReturnType<typeof cribOf>;
  runners?: RunningCrib["runners"];
  critters?: readonly Omit<StoredCritter, "runner" | "meal" | "order">[];
  holders?: ReadonlyMap<string, string>;
  meals?: ReadonlyMap<string, StoredMeal>;
  orders?: ReadonlyMap<string, StoredOrder>;
  tasks?: RunningCrib["tasks"];
  hires?: RunningCrib["hires"];
  furniture?: RunningCrib["furniture"];
  larder?: RunningCrib["larder"];
  pets?: RunningCrib["pets"];
  petStock?: RunningCrib["petStock"];
};

/** The whole crib, once every listener has reported. */
const runningCribOf = (cribId: string, parts: CribParts): RunningCrib | null => {
  const { crib, runners, critters, holders, meals, orders, tasks, furniture, larder } = parts;
  const { pets, petStock, hires } = parts;

  if (
    !crib ||
    !runners ||
    !critters ||
    !holders ||
    !meals ||
    !orders ||
    !tasks ||
    !hires ||
    !furniture ||
    !larder ||
    !pets ||
    !petStock
  ) {
    return null;
  }

  return {
    cribId,
    ...crib,
    runners,
    critters: critters.map((critter) => ({
      ...critter,
      meal: meals.get(critter.id) ?? null,
      order: orders.get(critter.id) ?? null,
      runner: holders.get(critter.id) ?? null,
    })),
    tasks,
    hires,
    furniture,
    larder,
    pets,
    petStock,
  };
};

/**
 * Calls back with the crib as a runner needs it whenever any part of it
 * changes, and returns how to stop. Twelve listeners feed one crib, which is
 * held back until each has reported once, so nobody acts on a crib half-loaded.
 * The documents' shapes come from `@punktown/models`, and the rules refuse any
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
  const children = (
    name:
      | "runners"
      | "critters"
      | "leases"
      | "meals"
      | "orders"
      | "tasks"
      | "hires"
      | "furniture"
      | "larder"
      | "pets",
  ) => collection(db, cribChildPath(cribId, name));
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
      children("meals"),
      (snapshot: QuerySnapshot) => report({ meals: new Map(snapshot.docs.map(mealOf)) }),
      onError,
    ),
    onSnapshot(
      children("orders"),
      (snapshot: QuerySnapshot) => report({ orders: new Map(snapshot.docs.map(orderOf)) }),
      onError,
    ),
    onSnapshot(
      children("tasks"),
      (snapshot: QuerySnapshot) => report({ tasks: snapshot.docs.map(taskOf) }),
      onError,
    ),
    onSnapshot(
      children("hires"),
      (snapshot: QuerySnapshot) => report({ hires: hiresOf(snapshot.docs) }),
      onError,
    ),
    onSnapshot(
      children("furniture"),
      (snapshot: QuerySnapshot) => report({ furniture: snapshot.docs.map(pieceOf) }),
      onError,
    ),
    onSnapshot(
      children("larder"),
      (snapshot: QuerySnapshot) => report({ larder: larderOf(snapshot.docs) }),
      onError,
    ),
    onSnapshot(
      children("pets"),
      (snapshot: QuerySnapshot) => report({ pets: petsOf(snapshot.docs) }),
      onError,
    ),
    onSnapshot(
      suppliesRef(db, cribId),
      (snapshot: DocumentSnapshot) => report({ petStock: stockFrom(snapshot) }),
      onError,
    ),
  ];

  return () => listeners.forEach((stop) => stop());
};
