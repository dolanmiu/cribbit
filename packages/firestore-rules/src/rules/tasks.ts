import type { IFirestoreRulesModelConstructor } from "@firestore-rules/model";

import {
  collections,
  type CribDocument,
  finishedTaskStates,
  olderTaskDefaults,
  type TaskDocument,
  taskStates,
} from "@cribbit/models";

import {
  allOf,
  anyOf,
  changesOnly,
  field,
  fieldOr,
  incoming,
  listOf,
  signedInUid,
  stampedNow,
  stored,
  unchanged,
} from "./conditions";
import { createContentRules } from "./contentRules";
import type { RootFunctions } from "./rootFunctions";

/** The states a task is still under way in, or waiting to be. */
const openStates = taskStates.filter(
  (state) => !(finishedTaskStates as readonly string[]).includes(state),
);

/** A field added after the first tasks were stored, which an older task lacks. */
type AddedField = keyof typeof olderTaskDefaults;

/**
 * The added fields a write may fill in beside the one it means to change,
 * when the task it changes was stored before them. Each is held to what it
 * was, or to `null`, by a rule of its own.
 */
const filledIn = (changing: AddedField): AddedField[] =>
  (Object.keys(olderTaskDefaults) as AddedField[]).filter((name) => name !== changing);

/**
 * A field of the stored task as it was, or what it stands for in a task
 * stored before the field existed: `null`, or `[]` for the tasks it waits for.
 */
const storedOrDefault = (name: AddedField): string =>
  fieldOr<TaskDocument>(stored, name, JSON.stringify(olderTaskDefaults[name]));

/** The write leaves a field added since as it was, counting one never stored as its default. */
const keeps = (name: AddedField): string =>
  `${field<TaskDocument>(incoming, name)} == ${storedOrDefault(name)}`;

/**
 * The write ends the task: it was waiting or under way, and now it's done or
 * failed. Only then does its runner say what the agent did, so a report is
 * always the agent's account of the work as it finished, never written over.
 */
const endsTask = (): string =>
  allOf(
    `${field<TaskDocument>(stored, "state")} in ${listOf(openStates)}`,
    `${field<TaskDocument>(incoming, "state")} in ${listOf(finishedTaskStates)}`,
  );

/** The states a task's agent is at work in, when it can be told something or stopped. */
const underWay = listOf(["active", "blocked"]);

/**
 * The write asks something of work under way and does nothing else: it
 * sets `name`, which nothing has set yet, to the signed-in person's request,
 * stamped with the server's time. So a message waits until its runner hands
 * it over before another can follow, and a task is stopped once.
 */
const asksOfWork = (name: "message" | "stop"): string => {
  const request = field<TaskDocument>(incoming, name);

  return allOf(
    changesOnly<TaskDocument>(name, "updatedAt", ...filledIn(name)),
    `${field<TaskDocument>(stored, "state")} in ${underWay}`,
    `${storedOrDefault(name)} == null`,
    `${request} != null`,
    `${request}.by == ${signedInUid}`,
    `${request}.at == request.time`,
  );
};

/**
 * The write asks for finished work's changes to be taken back, and does
 * nothing else: work an agent did, which nobody has asked to undo, or whose
 * last ask its runner has answered, as the signed-in person, stamped with
 * the server's time, waiting for its runner.
 */
const asksToUndo = (): string => {
  const undo = field<TaskDocument>(incoming, "undo");
  const asked = storedOrDefault("undo");

  return allOf(
    changesOnly<TaskDocument>("undo", "updatedAt", ...filledIn("undo")),
    `${field<TaskDocument>(stored, "state")} in ${listOf(finishedTaskStates)}`,
    `${storedOrDefault("report")} != null`,
    anyOf(`${asked} == null`, `${asked}.said != null`),
    `${undo} != null`,
    `${undo}.by == ${signedInUid}`,
    `${undo}.at == request.time`,
    `${undo}.said == null`,
  );
};

/**
 * The write answers the ask to undo some work, and does nothing else: once,
 * keeping who asked and when.
 */
const answersUndo = (): string => {
  const undo = field<TaskDocument>(incoming, "undo");
  const asked = storedOrDefault("undo");

  return allOf(
    changesOnly<TaskDocument>("undo", "updatedAt", ...filledIn("undo")),
    `${asked} != null`,
    `${asked}.said == null`,
    `${undo} != null`,
    `${undo}.by == ${asked}.by`,
    `${undo}.at == ${asked}.at`,
    `${undo}.said != null`,
  );
};

/**
 * The write asks for accepted work's pull request to be merged, as it's
 * accepted: the same write reviews the work as accepted, the work was done,
 * not let go after it stopped short, and delivered as a pull request, the
 * crib merges accepted work, and the ask is the reviewer's own, stamped with
 * the server's time, waiting for its runner.
 */
const asksToMerge = (): string => {
  const merge = field<TaskDocument>(incoming, "merge");
  const crib = `get(/databases/$(database)/documents/${collections.cribs}/$(cribId)).data`;
  const mergeOnAccept: keyof CribDocument = "mergeOnAccept";

  return allOf(
    `${storedOrDefault("merge")} == null`,
    `${field<TaskDocument>(stored, "state")} == 'done'`,
    `${storedOrDefault("review")} == null`,
    `${field<TaskDocument>(incoming, "review")} != null`,
    `${field<TaskDocument>(incoming, "review")}.verdict == 'accepted'`,
    `${storedOrDefault("pullRequest")} == true`,
    `${crib}.get('${mergeOnAccept}', false) == true`,
    `${merge} != null`,
    `${merge}.by == ${signedInUid}`,
    `${merge}.at == request.time`,
    `${merge}.said == null`,
  );
};

/**
 * The write says what came of merging accepted work's pull request, and does
 * nothing else: once, keeping who asked and when.
 */
const answersMerge = (): string => {
  const merge = field<TaskDocument>(incoming, "merge");
  const asked = storedOrDefault("merge");

  return allOf(
    changesOnly<TaskDocument>("merge", "updatedAt", ...filledIn("merge")),
    `${asked} != null`,
    `${asked}.said == null`,
    `${merge} != null`,
    `${merge}.by == ${asked}.by`,
    `${merge}.at == ${asked}.at`,
    `${merge}.said != null`,
  );
};

/**
 * The write keeps the conversation the agent of work under way opened, and
 * does nothing else: once, so a later try picks up the one the work had.
 */
const opensSession = (): string =>
  allOf(
    changesOnly<TaskDocument>("session", "updatedAt", ...filledIn("session")),
    `${field<TaskDocument>(stored, "state")} in ${underWay}`,
    `${storedOrDefault("session")} == null`,
    `${field<TaskDocument>(incoming, "session")} != null`,
  );

/**
 * The write looks finished work over and does nothing else: the task ended
 * with a report to read, nobody has reviewed it yet, and the review is the
 * signed-in person's own, stamped with the server's time. So a task is
 * reviewed once, and two players can't both send it back.
 */
const reviewsWork = (): string => {
  const review = field<TaskDocument>(incoming, "review");

  return allOf(
    changesOnly<TaskDocument>("review", "updatedAt", ...filledIn("review")),
    `${field<TaskDocument>(stored, "state")} in ${listOf(finishedTaskStates)}`,
    `${storedOrDefault("report")} != null`,
    `${storedOrDefault("review")} == null`,
    `${review} != null`,
    `${review}.by == ${signedInUid}`,
    `${review}.at == request.time`,
  );
};

/**
 * The crib's work. Anyone in the crib may queue a task or move one along, but
 * a task done stays done, so it earns the crib its acorns once (see
 * `createPursesRules`).
 *
 * What an agent said it did, and what its work cost, are written by the
 * write that ends its task, and stay. Anyone in the crib may look finished work over, once; a task sent
 * back is followed up by a new one that names it, and the name never moves.
 * A task an agent queued names a critter of the crib as its asker, which
 * never moves either, and so do the tasks a task waits for, the agent it
 * asks for, and whether it only looks.
 *
 * Anyone in the crib may tell the agent of work under way something, or ask
 * for the work to stop. A message waits for its runner to hand it over,
 * which clears it; a stop stays, to say who stopped the work. Anyone may ask
 * for finished work's changes to be taken back, which its runner answers.
 * In a crib that merges accepted work, accepting a pull request's work asks
 * for it to be merged, in the same write, which its runner answers too.
 */
export const createTasksRules = (root: RootFunctions): IFirestoreRulesModelConstructor => {
  const followed = field<TaskDocument>(incoming, "followUpOf");
  const asker = field<TaskDocument>(incoming, "queuedBy");
  const inCrib = (child: string, id: string) =>
    `exists(/databases/$(database)/documents/${collections.cribs}/$(cribId)/${child}/$(${id}))`;

  return createContentRules(root, {
    path: `/${collections.tasks}/{taskId}`,
    isValid: root.isTask,
    onCreate: [
      `${field<TaskDocument>(incoming, "createdBy")} == ${signedInUid}`,
      stampedNow<TaskDocument>("createdAt"),
      stampedNow<TaskDocument>("updatedAt"),
      `${field<TaskDocument>(incoming, "review")} == null`,
      `${field<TaskDocument>(incoming, "message")} == null`,
      `${field<TaskDocument>(incoming, "stop")} == null`,
      `${field<TaskDocument>(incoming, "undo")} == null`,
      `${field<TaskDocument>(incoming, "merge")} == null`,
      anyOf(`${followed} == null`, inCrib(collections.tasks, followed)),
      anyOf(`${asker} == null`, inCrib(collections.critters, asker)),
    ],
    onUpdate: [
      unchanged<TaskDocument>("createdBy"),
      unchanged<TaskDocument>("createdAt"),
      stampedNow<TaskDocument>("updatedAt"),
      anyOf(`${field<TaskDocument>(stored, "state")} != 'done'`, unchanged<TaskDocument>("state")),
      keeps("followUpOf"),
      keeps("queuedBy"),
      keeps("after"),
      keeps("agent"),
      keeps("scout"),
      keeps("pullRequest"),
      anyOf(keeps("session"), opensSession()),
      anyOf(keeps("report"), endsTask()),
      anyOf(keeps("spent"), endsTask()),
      anyOf(keeps("review"), reviewsWork()),
      anyOf(
        keeps("message"),
        asksOfWork("message"),
        `${field<TaskDocument>(incoming, "message")} == null`,
      ),
      anyOf(keeps("stop"), asksOfWork("stop")),
      anyOf(keeps("undo"), asksToUndo(), answersUndo()),
      anyOf(keeps("merge"), asksToMerge(), answersMerge()),
    ],
    // A hosted crib's runner reads the queue to see what each critter has to do.
    server: {},
  });
};
