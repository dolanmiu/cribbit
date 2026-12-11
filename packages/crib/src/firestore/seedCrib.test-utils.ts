import { taskReviewDefaults } from "@cribbit/models";

import { owner, sampleCrib, sampleMinute } from "../sampleCrib.test-utils";
import { firestore } from "./fakeFirestore.test-utils";

/** A stored timestamp, as the fake Firestore hands them back. */
export const storedAt = (ms: number) => ({ toMillis: () => ms });

/** A stored document as it was before critters and runners had homes. */
export const withoutHome = (data: Record<string, unknown>): Record<string, unknown> => {
  return Object.fromEntries(Object.entries(data).filter(([key]) => key !== "home"));
};

/**
 * Stores the sample crib under `cribId` as Firestore would hold it: the crib
 * with its clock set and kept when the fake server stamps, its three critters
 * with no leases, and one task. It notifies nobody, so seed before watching.
 */
export const seedCrib = (cribId = "crib-1"): void => {
  const stamp = storedAt(firestore.stampedAt);

  firestore.docs.set(`cribs/${cribId}`, {
    name: "Mossbell Meadow",
    ownerUid: owner.uid,
    hosting: "local",
    createdAt: stamp,
    clock: { minute: sampleMinute, speed: "play", setAt: stamp, keptAt: stamp },
    timeZone: "Europe/London",
  });

  for (const { id, name, species, home, status, activity, question, needs } of sampleCrib()
    .critters) {
    firestore.docs.set(`cribs/${cribId}/critters/${id}`, {
      name,
      species,
      home,
      status,
      activity,
      question,
      needs,
      position: { x: 0, z: 0 },
      createdAt: stamp,
    });
  }

  firestore.docs.set(`cribs/${cribId}/tasks/tidy`, {
    critterId: "pip",
    title: "Tidy the README",
    state: "active",
    order: 0,
    createdBy: owner.uid,
    createdAt: stamp,
    updatedAt: stamp,
    ...taskReviewDefaults,
  });
};
