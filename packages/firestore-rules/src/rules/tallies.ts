import type { IFirestoreRulesModelConstructor } from "@firestore-rules/model";

import {
  collections,
  mainTalliesId,
  type TalliesDocument,
  type TallyKind,
  tallyKinds,
  type TaskDocument,
  treasureFinds,
  treasureKinds,
} from "@punktown/models";

import {
  allOf,
  anyOf,
  field,
  fieldOr,
  incoming,
  signedInUid,
  stampedNow,
  stored,
} from "./conditions";
import { createContentRules } from "./contentRules";
import { inCrib } from "./purses";
import type { RootFunctions } from "./rootFunctions";

/** The crib's tallies, for rules on what they let the crib place. */
const tallies = inCrib(collections.tallies, mainTalliesId);

/**
 * A crib's tallies, which turn up its treasures. Any member may count, but
 * only what the same write does to a task: one `done` as a task moves to
 * done, and one `lookedOver` as a review appears on a task. A task is done
 * once and reviewed once, so each counts once, and each write moves its own
 * tally alone. A crib that has counted nothing counts on from none, and
 * nobody takes the tallies away, since that would lose what the crib found.
 */
export const createTalliesRules = (root: RootFunctions): IFirestoreRulesModelConstructor => {
  const change = field<TalliesDocument>(incoming, "change");
  const task = inCrib(collections.tasks, `$(${change}.id)`);
  const stateOf = (data: string): string => field<TaskDocument>(data, "state");
  // A task stored before reviews has no review field, which counts as none.
  const reviewOf = (data: string): string => fieldOr<TaskDocument>(data, "review", "null");
  const countsOne = (kind: TallyKind, before: (each: TallyKind) => string): string =>
    allOf(
      ...tallyKinds.map(
        (each) =>
          `${field<TalliesDocument>(incoming, each)} == ${before(each)}${each === kind ? " + 1" : ""}`,
      ),
    );
  const counted = (before: (each: TallyKind) => string): string =>
    anyOf(
      allOf(
        `${change}.kind == 'done'`,
        `${stateOf(`get(${task}).data`)} != 'done'`,
        `${stateOf(`getAfter(${task}).data`)} == 'done'`,
        countsOne("done", before),
      ),
      allOf(
        `${change}.kind == 'lookedOver'`,
        `${reviewOf(`get(${task}).data`)} == null`,
        `${reviewOf(`getAfter(${task}).data`)} != null`,
        countsOne("lookedOver", before),
      ),
    );
  const stamped = [
    `talliesId == '${mainTalliesId}'`,
    `${field<TalliesDocument>(incoming, "changedBy")} == ${signedInUid}`,
    stampedNow<TalliesDocument>("changedAt"),
  ];

  return createContentRules(root, {
    path: `/${collections.tallies}/{talliesId}`,
    isValid: root.isTallies,
    onCreate: [...stamped, counted(() => "0")],
    onUpdate: [...stamped, counted((each) => field<TalliesDocument>(stored, each))],
    onDelete: ["false"],
  });
};

/** A map literal over every treasure, in rules source, from `pick`. */
const byTreasure = (pick: (kind: (typeof treasureKinds)[number]) => string): string => {
  return `{${treasureKinds.map((kind) => `'${kind}': ${pick(kind)}`).join(", ")}}`;
};

/**
 * Whether the crib has found the treasure of `kind` (rules source): the tally
 * that turns it up has reached its milestone. A crib with no tallies yet has
 * found nothing.
 */
export const found = (kind: string): string => {
  const tally = `${byTreasure((each) => `'${treasureFinds[each].tally}'`)}[${kind}]`;
  const reach = `${byTreasure((each) => `${treasureFinds[each].reach}`)}[${kind}]`;

  return allOf(`exists(${tallies})`, `get(${tallies}).data[${tally}] >= ${reach}`);
};
