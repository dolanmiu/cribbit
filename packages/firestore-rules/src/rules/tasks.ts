import type { IFirestoreRulesModelConstructor } from "@firestore-rules/model";

import {
  collections,
  type CribDocument,
  finishedTaskStates,
  type HireDocument,
  olderTaskDefaults,
  type TaskDocument,
  taskStates,
} from "@punktown/models";

import {
  allOf,
  anyOf,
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
import { runsCritter } from "./leases";
import type { RootFunctions } from "./rootFunctions";

/** The states a task is still under way in, or waiting to be. */
const openStates = taskStates.filter(
  (state) => !(finishedTaskStates as readonly string[]).includes(state),
);

/** A field added after the first tasks were stored, which an older task lacks. */
type AddedField = keyof typeof olderTaskDefaults;

/** The fields every task has had from the first, but for who made it and when, which never change. */
const firstFields = [
  "critterId",
  "title",
  "state",
  "order",
] as const satisfies readonly (keyof TaskDocument)[];

/**
 * The write does nothing to the work itself: what it is, whose, and how far
 * along. The fields added since are each held by a rule of their own, which
 * lets a write fill in the ones a task stored before them lacks, so only
 * these need naming. Naming few matters: Firestore weighs a write by how much
 * its rules work out, and sending work back is two writes weighed as one.
 */
const leavesTheWork = (): string =>
  `!${incoming}.diff(${stored}).affectedKeys().hasAny(${listOf(firstFields)})`;

/** The fields set as a task is queued, and never changed. */
const settledFields = [
  "followUpOf",
  "queuedBy",
  "partOf",
  "instructions",
  "after",
  "agent",
  "scout",
  "pullRequest",
] as const satisfies readonly AddedField[];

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
 * The write leaves what was settled as the task was queued: none of it
 * changes or, in a task stored before some of it, it's filled in.
 */
const keepsWhatWasSettled = (): string =>
  anyOf(
    `!${incoming}.diff(${stored}).affectedKeys().hasAny(${listOf(settledFields)})`,
    allOf(...settledFields.map(keeps)),
  );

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
 * The task's work has been started and isn't over: its agent is at it, or it
 * waits in the queue for its parts, with the conversation it had still open.
 */
const isStarted = (): string =>
  anyOf(
    `${field<TaskDocument>(stored, "state")} in ${underWay}`,
    allOf(
      `${field<TaskDocument>(stored, "state")} == 'queued'`,
      `${storedOrDefault("session")} != null`,
    ),
  );

/**
 * The write asks something of work already started and does nothing else: it
 * sets `name`, which nothing has set yet, to the signed-in person's request,
 * stamped with the server's time. So a message waits until its runner hands
 * it over before another can follow, and a task is stopped once.
 */
const asksOfWork = (name: "message" | "stop"): string => {
  const request = field<TaskDocument>(incoming, name);

  return allOf(
    leavesTheWork(),
    isStarted(),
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
    leavesTheWork(),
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
    leavesTheWork(),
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
    leavesTheWork(),
    `${asked} != null`,
    `${asked}.said == null`,
    `${merge} != null`,
    `${merge}.by == ${asked}.by`,
    `${merge}.at == ${asked}.at`,
    `${merge}.said != null`,
  );
};

/**
 * The write keeps the conversation the agent of work under way has open, and
 * does nothing else, so a later try picks it up, or the same one does once its
 * parts are in. An agent that couldn't pick its last one up has opened another.
 */
const opensSession = (): string =>
  allOf(
    leavesTheWork(),
    `${field<TaskDocument>(stored, "state")} in ${underWay}`,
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
    leavesTheWork(),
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
 * which clears it; a stop stays, to say who stopped the work. The same goes
 * for work waiting for its parts. Anyone may ask for finished work's changes to be taken back, which its runner answers.
 * In a crib that merges accepted work, accepting a pull request's work asks
 * for it to be merged, in the same write, which its runner answers too.
 *
 * A part of a manager's job names the manager's own task, and only whoever
 * runs the manager shares one out, to a critter that has agreed to work for
 * it. One sent back stays a part of the same job, whoever sends it.
 */
export const createTasksRules = (root: RootFunctions): IFirestoreRulesModelConstructor => {
  const followed = field<TaskDocument>(incoming, "followUpOf");
  const asker = field<TaskDocument>(incoming, "queuedBy");
  const job = field<TaskDocument>(incoming, "partOf");
  const at = (child: string, id: string) =>
    `/databases/$(database)/documents/${collections.cribs}/$(cribId)/${child}/$(${id})`;
  const inCrib = (child: string, id: string) => `exists(${at(child, id)})`;
  const read = (child: string, id: string) => `get(${at(child, id)}).data`;
  const hire = read(
    collections.hires,
    `${asker} + '_' + ${field<TaskDocument>(incoming, "critterId")}`,
  );
  const sharedOut = allOf(
    `${asker} != null`,
    runsCritter(asker),
    `${read(collections.tasks, job)}.critterId == ${asker}`,
    `${read(collections.tasks, job)}.state in ${listOf(openStates)}`,
    ...(["managerAnswer", "hiredAnswer"] as const satisfies readonly (keyof HireDocument)[]).map(
      (answer) => `${hire}.${answer}.agrees == true`,
    ),
  );
  const sentBack = allOf(
    `${followed} != null`,
    `${fieldOr<TaskDocument>(read(collections.tasks, followed), "partOf", "null")} == ${job}`,
    `${read(collections.tasks, followed)}.queuedBy == ${asker}`,
  );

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
      anyOf(`${job} == null`, sentBack, sharedOut),
    ],
    onUpdate: [
      unchanged<TaskDocument>("createdBy"),
      unchanged<TaskDocument>("createdAt"),
      stampedNow<TaskDocument>("updatedAt"),
      anyOf(`${field<TaskDocument>(stored, "state")} != 'done'`, unchanged<TaskDocument>("state")),
      keepsWhatWasSettled(),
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
