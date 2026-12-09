import { FirestoreRulesModel, type IFirestoreRulesModelConstructor } from "@firestore-rules/model";

import {
  type ChatDocument,
  chatSettings,
  collections,
  type CritterDocument,
  type FurnitureDocument,
  type HookDocument,
  type KeepsakeDocument,
  type LeaseDocument,
  mainPlanId,
  type PlanDocument,
  type PluginDocument,
  type TaskDocument,
} from "@cribbit/models";

import {
  allOf,
  anyOf,
  type BooleanFunction,
  call,
  changesOnly,
  type Condition,
  field,
  fieldOr,
  incoming,
  listOf,
  rule,
  signedInUid,
  stampedNow,
  stored,
  unchanged,
} from "./conditions";
import type { RootFunctions } from "./rootFunctions";
import { isLiveRunner } from "./runners";

type ContentRules = {
  readonly path: string;
  /** The schema check from the root that every write has to pass. */
  readonly isValid: BooleanFunction;
  /** What else a new document must satisfy, such as who and when it records. */
  readonly onCreate: readonly string[];
  /** What else a changed document must satisfy, usually that its history stays put. */
  readonly onUpdate: readonly string[];
  /**
   * What Cribbit's server may do here in a hosted crib, which is only what
   * running the crib takes: read, and, where it names the conditions, update.
   * Anything left out is the members' alone.
   */
  readonly server?: { readonly onUpdate?: readonly string[] };
};

/**
 * Something inside a crib that every member may read and write alike, held to
 * its schema on every write. Players build, queue work and tend critters
 * together, so these differ only in what each records about who and when.
 */
const createContentRules = (
  root: RootFunctions,
  content: ContentRules,
): IFirestoreRulesModelConstructor => {
  const isMember = (): string => call(root.isCribMember, "cribId");
  const isMemberAfter = (): string => call(root.isCribMemberAfter, "cribId");
  const isValid = call(content.isValid, incoming);
  const isReader = (): string =>
    content.server === undefined ? isMember() : call(root.isCribRunner, "cribId");
  const byMember = allOf(isMemberAfter(), isValid, ...content.onUpdate);
  const serverUpdate = content.server?.onUpdate;

  return class extends FirestoreRulesModel {
    override get path(): string {
      return content.path;
    }

    override get(): Condition {
      return rule(isReader());
    }

    override list(): Condition {
      return rule(isReader());
    }

    override create(): Condition {
      return rule(allOf(isMemberAfter(), isValid, ...content.onCreate));
    }

    override update(): Condition {
      return rule(
        serverUpdate === undefined
          ? byMember
          : anyOf(byMember, allOf(call(root.isHostingServer, "cribId"), ...serverUpdate, isValid)),
      );
    }

    override delete(): Condition {
      return rule(isMember());
    }
  };
};

/** The crib's walls and fittings: one document, written whole by every building gesture. */
export const createPlansRules = (root: RootFunctions): IFirestoreRulesModelConstructor => {
  const stamped = [
    `planId == '${mainPlanId}'`,
    `${field<PlanDocument>(incoming, "updatedBy")} == ${signedInUid}`,
    stampedNow<PlanDocument>("updatedAt"),
  ];

  return createContentRules(root, {
    path: `/${collections.plans}/{planId}`,
    isValid: root.isPlan,
    onCreate: stamped,
    onUpdate: stamped,
  });
};

/** What a critter is doing, which only the runner running it changes. */
const livedFields: readonly (keyof CritterDocument & string)[] = [
  "status",
  "activity",
  "question",
  "needs",
  "position",
];

/**
 * The write answers the question the critter's agent is waiting on, and does
 * nothing else: the question stays as its runner asked it, it had no answer
 * yet, and "always" only where the agent offered it. A question is answered
 * once, so two players answering together can't both have their way.
 */
const answersQuestion = (): string => {
  const asked = fieldOr<CritterDocument>(stored, "question", "null");
  const answered = field<CritterDocument>(incoming, "question");

  return allOf(
    changesOnly<CritterDocument>("question"),
    `${asked} is map`,
    `${asked}.answer == null`,
    `${answered} is map`,
    `${answered}.diff(${asked}).affectedKeys().hasOnly(['answer'])`,
    `${answered}.answer != null`,
    anyOf(`${answered}.answer != 'always'`, `${asked}.canAlways == true`),
  );
};

/**
 * Critters. Anyone in the crib may rename one, but while a live runner holds its
 * lease, only that runner's owner changes what it is doing. That fences out a
 * computer that lost the lease while it was asleep and wakes to write what it
 * last knew over the new runner's work. A critter's home never changes, since
 * its agent's work is in that checkout; one stored before homes existed has
 * none, and keeps none. Anyone in the crib may answer what its agent asks,
 * which is the one change to what it is doing that isn't the runner's. In a hosted crib, Cribbit's server changes what a
 * critter it holds is doing, and nothing else about it.
 */
export const createCrittersRules = (root: RootFunctions): IFirestoreRulesModelConstructor => {
  const lease = `/databases/$(database)/documents/${collections.cribs}/$(cribId)/${collections.leases}/$(critterId)`;
  const holder = `get(${lease}).data`;
  const keepsHome = `${field<CritterDocument>(incoming, "home")} == ${fieldOr<CritterDocument>(stored, "home", "null")}`;

  return createContentRules(root, {
    path: `/${collections.critters}/{critterId}`,
    isValid: root.isCritter,
    onCreate: [stampedNow<CritterDocument>("createdAt")],
    onUpdate: [
      unchanged<CritterDocument>("createdAt"),
      keepsHome,
      anyOf(
        `!${incoming}.diff(${stored}).affectedKeys().hasAny(${listOf(livedFields)})`,
        `!exists(${lease})`,
        `${field<LeaseDocument>(holder, "uid")} == ${signedInUid}`,
        `!${isLiveRunner(field<LeaseDocument>(holder, "runner"))}`,
        answersQuestion(),
      ),
    ],
    server: {
      onUpdate: [
        changesOnly<CritterDocument>(...livedFields, "home"),
        keepsHome,
        `exists(${lease})`,
        `${field<LeaseDocument>(holder, "uid")} == ${signedInUid}`,
      ],
    },
  });
};

export const createTasksRules = (root: RootFunctions): IFirestoreRulesModelConstructor => {
  return createContentRules(root, {
    path: `/${collections.tasks}/{taskId}`,
    isValid: root.isTask,
    onCreate: [
      `${field<TaskDocument>(incoming, "createdBy")} == ${signedInUid}`,
      stampedNow<TaskDocument>("createdAt"),
      stampedNow<TaskDocument>("updatedAt"),
    ],
    onUpdate: [
      unchanged<TaskDocument>("createdBy"),
      unchanged<TaskDocument>("createdAt"),
      stampedNow<TaskDocument>("updatedAt"),
    ],
    // A hosted crib's runner reads the queue to see what each critter has to do.
    server: {},
  });
};

export const createFurnitureRules = (root: RootFunctions): IFirestoreRulesModelConstructor => {
  return createContentRules(root, {
    path: `/${collections.furniture}/{itemId}`,
    isValid: root.isFurniture,
    onCreate: [
      `${field<FurnitureDocument>(incoming, "placedBy")} == ${signedInUid}`,
      stampedNow<FurnitureDocument>("placedAt"),
    ],
    onUpdate: [unchanged<FurnitureDocument>("placedBy"), unchanged<FurnitureDocument>("placedAt")],
  });
};

/**
 * What furniture shows from outside the crib, written by an agent through
 * its runner's account. Each hook has one document, whose id says which
 * piece and hook it is, so two documents never claim the same hook.
 */
export const createHooksRules = (root: RootFunctions): IFirestoreRulesModelConstructor => {
  const stamped = [
    `hookId == ${field<HookDocument>(incoming, "furnitureId")} + '_' + ${field<HookDocument>(incoming, "hook")}`,
    `${field<HookDocument>(incoming, "setBy")} == ${signedInUid}`,
    stampedNow<HookDocument>("setAt"),
  ];

  return createContentRules(root, {
    path: `/${collections.hooks}/{hookId}`,
    isValid: root.isHook,
    onCreate: stamped,
    onUpdate: stamped,
  });
};

/**
 * Two critters' agents chatting, each line written by the terminal running
 * the critter whose turn it is. A pair keeps one document, under the id their
 * two critters make in either order, and every write is stamped with the
 * server's time, so a chat left hanging can be seen to be.
 */
export const createChatsRules = (root: RootFunctions): IFirestoreRulesModelConstructor => {
  const critter = (index: number): string =>
    `${field<ChatDocument>(incoming, "critters")}[${index}]`;
  const lines = field<ChatDocument>(incoming, "lines");
  // The schema can only count the lines, so each is held to a sentence or two here.
  const eachLine = Array.from({ length: chatSettings.mostLines }, (_, index) =>
    anyOf(
      `${lines}.size() <= ${index}`,
      `(${lines}[${index}] is string && ${lines}[${index}].size() <= ${chatSettings.lineLength})`,
    ),
  );
  const stamped = [
    `${field<ChatDocument>(incoming, "critters")}.size() == 2`,
    ...eachLine,
    `chatId in [${critter(0)} + '_' + ${critter(1)}, ${critter(1)} + '_' + ${critter(0)}]`,
    stampedNow<ChatDocument>("updatedAt"),
  ];

  return createContentRules(root, {
    path: `/${collections.chats}/{chatId}`,
    isValid: root.isChat,
    onCreate: [
      ...stamped,
      `${field<ChatDocument>(incoming, "startedBy")} == ${signedInUid}`,
      stampedNow<ChatDocument>("startedAt"),
    ],
    onUpdate: [
      ...stamped,
      anyOf(
        unchanged<ChatDocument>("startedBy"),
        `${field<ChatDocument>(incoming, "startedBy")} == ${signedInUid}`,
      ),
    ],
  });
};

/**
 * What finished work left in the world, written once by an agent through its
 * runner's account and never changed, though anyone in the crib may clear one
 * away. A keepsake on the web is a link players open, so it must be `http` or
 * `https`: never a `javascript:` or `data:` address.
 */
export const createKeepsakesRules = (root: RootFunctions): IFirestoreRulesModelConstructor => {
  return createContentRules(root, {
    path: `/${collections.keepsakes}/{keepsakeId}`,
    isValid: root.isKeepsake,
    onCreate: [
      `${field<KeepsakeDocument>(incoming, "leftBy")} == ${signedInUid}`,
      stampedNow<KeepsakeDocument>("leftAt"),
      `(${field<KeepsakeDocument>(incoming, "place")} != 'web' || ${field<KeepsakeDocument>(incoming, "where")}.matches('https?://.+'))`,
    ],
    onUpdate: ["false"],
  });
};

/**
 * The remote MCP servers every critter's agent is given. Anyone in the crib
 * may add one or take one away, but not change one, and its address must be
 * `https`, or plain `http` only on the computer it runs on, as the Options
 * page asks: a server is handed to agents, so it must never be a `file:` or
 * `javascript:` address, or a plain-text connection across the network.
 */
export const createPluginsRules = (root: RootFunctions): IFirestoreRulesModelConstructor => {
  const url = field<PluginDocument>(incoming, "url");

  return createContentRules(root, {
    path: `/${collections.plugins}/{pluginId}`,
    isValid: root.isPlugin,
    onCreate: [
      `${field<PluginDocument>(incoming, "addedBy")} == ${signedInUid}`,
      stampedNow<PluginDocument>("addedAt"),
      anyOf(
        `${url}.matches('https://[^/@]+(/.*)?')`,
        `${url}.matches('http://(localhost|127[.]0[.]0[.]1|\\\\[::1\\\\])(:[0-9]+)?(/.*)?')`,
      ),
    ],
    onUpdate: ["false"],
  });
};
