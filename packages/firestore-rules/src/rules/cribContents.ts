import type { IFirestoreRulesModelConstructor } from "@firestore-rules/model";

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
  treasureKinds,
} from "@punktown/models";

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
import { paidFor } from "./purses";
import type { RootFunctions } from "./rootFunctions";
import { isLiveRunner } from "./runners";
import { found } from "./tallies";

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
  "workingAt",
  "errand",
  "quietSince",
  "needs",
  "position",
];

/**
 * The write answers the question the critter's agent is waiting on, and does
 * nothing else: the question stays as its runner asked it, it had no answer
 * yet, and "once" and "always" only where the agent offered them. A question is answered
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
    anyOf(`${answered}.answer != 'once'`, `${asked}.canOnce == true`),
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
 * which is the one change to what it is doing that isn't the runner's. In a hosted crib, PunkTown's server changes what a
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

/**
 * Furniture. Anyone in the crib may place a piece, move it or put it away. A
 * new piece from the shop is paid for in acorns by the same write (see
 * `createPursesRules`). A treasure is free once the crib has found it (see
 * `createTalliesRules`), and stands under its own kind as its id, so there is
 * only ever one of each. A piece stays what it is, so moving one never turns
 * it into another.
 */
export const createFurnitureRules = (root: RootFunctions): IFirestoreRulesModelConstructor => {
  const kind = field<FurnitureDocument>(incoming, "kind");
  const treasure = `${kind} in ${listOf(treasureKinds)}`;

  return createContentRules(root, {
    path: `/${collections.furniture}/{itemId}`,
    isValid: root.isFurniture,
    onCreate: [
      `${field<FurnitureDocument>(incoming, "placedBy")} == ${signedInUid}`,
      stampedNow<FurnitureDocument>("placedAt"),
      anyOf(
        allOf(`!(${treasure})`, paidFor("itemId")),
        allOf(treasure, `itemId == ${kind}`, found(kind)),
      ),
    ],
    onUpdate: [
      unchanged<FurnitureDocument>("kind"),
      unchanged<FurnitureDocument>("placedBy"),
      unchanged<FurnitureDocument>("placedAt"),
    ],
    // A hosted crib's runner reads the furniture to see what its critters can cook with.
    server: {},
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
