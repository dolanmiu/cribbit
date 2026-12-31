import { serverTimestamp, type WithFieldValue } from "firebase/firestore";

import { olderTaskDefaults, type TaskDocument } from "@punktown/models";

/** A task about to join a critter's queue. */
export type NewTask = {
  readonly id: string;
  readonly critterId: string;
  readonly title: string;
  readonly order: number;
  readonly createdBy: string;
  /** The critter whose agent queued it through the crib's tools; left out when a person does. */
  readonly queuedBy?: string;
  /** The manager's own task it's a part of; left out for work that stands on its own. */
  readonly partOf?: string | null;
  /** What its agent needs to know beyond the title; left out when the title says it all. */
  readonly instructions?: string | null;
  /** The task it takes up again, for a part its manager sent back; left out for new work. */
  readonly followUpOf?: string | null;
  /** Tasks it waits for, by id, when it's one step of a job that needs others' work first. */
  readonly after?: readonly string[];
  /** The agent it asks for by name, such as `codex`; left out or `null` to leave it to the checkout. */
  readonly agent?: string | null;
  /** Whether it's a question to look into, changing nothing; left out for a change. */
  readonly scout?: boolean;
  /** Whether its work is delivered as a pull request; left out to leave it where it's done. */
  readonly pullRequest?: boolean;
};

/** A new task as it's stored, for whichever write puts it in the queue. */
export const queuedTask = ({
  critterId,
  title,
  order,
  createdBy,
  queuedBy,
  partOf = olderTaskDefaults.partOf,
  instructions = olderTaskDefaults.instructions,
  followUpOf = olderTaskDefaults.followUpOf,
  after = olderTaskDefaults.after,
  agent = olderTaskDefaults.agent,
  scout = olderTaskDefaults.scout,
  pullRequest = olderTaskDefaults.pullRequest,
}: NewTask): WithFieldValue<TaskDocument> => {
  const now = serverTimestamp();

  return {
    ...olderTaskDefaults,
    critterId,
    title,
    order,
    createdBy,
    queuedBy: queuedBy ?? null,
    partOf,
    instructions,
    followUpOf,
    after,
    agent,
    scout,
    pullRequest,
    state: "queued",
    createdAt: now,
    updatedAt: now,
  };
};
