import {
  doc,
  type Firestore,
  serverTimestamp,
  setDoc,
  type WithFieldValue,
} from "firebase/firestore";

import { cribChildPath, type Errand, type OrderDocument } from "@punktown/models";

/**
 * Sends a critter to `furnitureId` to do `errand`, as the person `uid`: to
 * watch a television, say, or cook from a fridge. It writes over whatever
 * the critter was last sent to do, and waits there until the critter's runner
 * sets it off, once the critter is free, for every player to see together.
 */
export const sendCritter = (
  db: Firestore,
  cribId: string,
  critterId: string,
  furnitureId: string,
  errand: Errand,
  uid: string,
): Promise<void> => {
  const order: WithFieldValue<OrderDocument> = {
    furnitureId,
    errand,
    givenBy: uid,
    givenAt: serverTimestamp(),
    startedAt: null,
    minutes: null,
  };

  return setDoc(doc(db, cribChildPath(cribId, "orders", critterId)), order);
};
