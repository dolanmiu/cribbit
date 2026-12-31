import { collection, type Firestore, getDocs } from "firebase/firestore";

import { cribChildPath, type CribCollection } from "@punktown/models";

import type { StoredBrief } from "../briefs/briefs";
import type { StoredHire } from "../hires/hires";
import type { QueuedTask, StoredCritter, StoredRunner } from "../runningCrib";
import { briefsOf } from "./briefStore";
import { hiresOf } from "./hireStore";
import { critterOf, holderOf, runnerOf, taskOf } from "./readCrib";

/** A critter as an agent sharing work out reads it. */
export type HouseholdCritter = Pick<StoredCritter, "id" | "name" | "species" | "home" | "status">;

/**
 * The household as an agent sharing work out reads it: who's in it and what
 * each is there for, which runner holds each, and the work already queued.
 */
export type Household = {
  readonly critters: readonly HouseholdCritter[];
  readonly tasks: readonly QueuedTask[];
  readonly runners: readonly StoredRunner[];
  /** The runner holding each critter's lease, by the critter's id. */
  readonly holders: ReadonlyMap<string, string>;
  /** Who each critter somebody has described is. */
  readonly briefs: readonly StoredBrief[];
  /** Who works for whom, and the offers of it still to be answered. */
  readonly hires: readonly StoredHire[];
};

/**
 * Reading the household once, for the crib's tools. The runners follow the
 * crib live; an agent asking who could take some work only needs it as it
 * stands when it asks.
 */
export type HouseholdStore = {
  read(cribId: string): Promise<Household>;
};

export const createHouseholdStore = (db: Firestore): HouseholdStore => {
  const all = (cribId: string, child: CribCollection) =>
    getDocs(collection(db, cribChildPath(cribId, child)));

  return {
    async read(cribId) {
      const [critters, tasks, runners, leases, briefs, hires] = await Promise.all([
        all(cribId, "critters"),
        all(cribId, "tasks"),
        all(cribId, "runners"),
        all(cribId, "leases"),
        all(cribId, "briefs"),
        all(cribId, "hires"),
      ]);

      return {
        critters: critters.docs.map(critterOf),
        tasks: tasks.docs.map(taskOf),
        runners: runners.docs.map(runnerOf),
        holders: new Map(leases.docs.map(holderOf)),
        briefs: briefsOf(briefs.docs),
        hires: hiresOf(hires.docs),
      };
    },
  };
};
