import { FirestoreRulesModel, type IFirestoreRulesModelConstructor } from "@firestore-rules/model";

import {
  allOf,
  anyOf,
  type BooleanFunction,
  call,
  type Condition,
  incoming,
  rule,
} from "./conditions";
import type { RootFunctions } from "./rootFunctions";

/** How one kind of crib content is held: its path, its schema and what each write must add. */
export type ContentRules = {
  readonly path: string;
  /** The schema check from the root that every write has to pass. */
  readonly isValid: BooleanFunction;
  /** What else a new document must satisfy, such as who and when it records. */
  readonly onCreate: readonly string[];
  /** What else a changed document must satisfy, usually that its history stays put. */
  readonly onUpdate: readonly string[];
  /** What a deletion must satisfy beyond coming from a member; `["false"]` keeps it for good. */
  readonly onDelete?: readonly string[];
  /**
   * What PunkTown's server may do here in a hosted crib, which is only what
   * running the crib takes: read, and, where it names the conditions, create
   * or update. Anything left out is the members' alone.
   */
  readonly server?: {
    readonly onCreate?: readonly string[];
    readonly onUpdate?: readonly string[];
  };
};

/**
 * Something inside a crib that every member may read and write alike, held to
 * its schema on every write. Players build, queue work and tend critters
 * together, so these differ only in what each records about who and when.
 */
export const createContentRules = (
  root: RootFunctions,
  content: ContentRules,
): IFirestoreRulesModelConstructor => {
  const isMember = (): string => call(root.isCribMember, "cribId");
  const isMemberAfter = (): string => call(root.isCribMemberAfter, "cribId");
  const isValid = call(content.isValid, incoming);
  const isReader = (): string =>
    content.server === undefined ? isMember() : call(root.isCribRunner, "cribId");
  const byMember = allOf(isMemberAfter(), isValid, ...content.onUpdate);
  const newByMember = allOf(isMemberAfter(), isValid, ...content.onCreate);
  const serverCreate = content.server?.onCreate;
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
      return rule(
        serverCreate === undefined
          ? newByMember
          : anyOf(
              newByMember,
              allOf(call(root.isHostingServer, "cribId"), ...serverCreate, isValid),
            ),
      );
    }

    override update(): Condition {
      return rule(
        serverUpdate === undefined
          ? byMember
          : anyOf(byMember, allOf(call(root.isHostingServer, "cribId"), ...serverUpdate, isValid)),
      );
    }

    override delete(): Condition {
      return rule(allOf(isMember(), ...(content.onDelete ?? [])));
    }
  };
};
