import type { IFirestoreRulesModelConstructor } from "@firestore-rules/model";

import {
  type BoardDocument,
  boardSettings,
  type CardDocument,
  collections,
  limits,
  type SheetDocument,
} from "@punktown/models";

import { anyOf, field, incoming, signedInUid, stampedNow, unchanged } from "./conditions";
import { createContentRules } from "./contentRules";
import type { RootFunctions } from "./rootFunctions";

/** A piece of furniture standing in this crib, by the rules expression for its id. */
const pieceExists = (furnitureId: string): string => {
  return `exists(/databases/$(database)/documents/${collections.cribs}/$(cribId)/${collections.furniture}/$(${furnitureId}))`;
};

/**
 * Where something's kept elsewhere is a link players open, so it must be
 * `http` or `https`: never a `javascript:` or `data:` address.
 */
const opensSafely = (keptIn: string): string => {
  return anyOf(`${keptIn} == null`, `${keptIn}.where.matches('https?://.+')`);
};

/**
 * Every name in `list` is a word or two. The schema can only count a list's
 * items, and the rules have no loops, so each place is checked in turn.
 */
const eachName = (list: string, most: number): string[] => {
  return Array.from(
    { length: most },
    (_, index) =>
      `(${list}.size() <= ${index} || (${list}[${index}] is string && ${list}[${index}].size() > 0 && ${list}[${index}].size() <= ${limits.name}))`,
  );
};

/**
 * How a kanban board is laid out: its columns and swim lanes, under the id of
 * the piece it belongs to, which must be standing in the crib. Anyone in it
 * may set them, as the agents they run do. A board copied from elsewhere
 * links to where it's kept, which players open, so that must be `http` or
 * `https`: never a `javascript:` or `data:` address.
 */
export const createBoardsRules = (root: RootFunctions): IFirestoreRulesModelConstructor => {
  const columns = field<BoardDocument>(incoming, "columns");

  const stamped = [
    `${field<BoardDocument>(incoming, "setBy")} == ${signedInUid}`,
    stampedNow<BoardDocument>("setAt"),
    `${columns}.size() > 0`,
    ...eachName(columns, boardSettings.mostColumns),
    ...eachName(field<BoardDocument>(incoming, "lanes"), boardSettings.mostLanes),
    pieceExists("boardId"),
    opensSafely(field<BoardDocument>(incoming, "keptIn")),
  ];

  return createContentRules(root, {
    path: `/${collections.boards}/{boardId}`,
    isValid: root.isBoard,
    onCreate: stamped,
    onUpdate: stamped,
  });
};

/**
 * A card on a kanban board. It's added onto a board standing in the crib and
 * stays on it, stamped with who wrote it last and when.
 */
export const createCardsRules = (root: RootFunctions): IFirestoreRulesModelConstructor => {
  const stamped = [
    `${field<CardDocument>(incoming, "writtenBy")} == ${signedInUid}`,
    stampedNow<CardDocument>("writtenAt"),
    `${field<CardDocument>(incoming, "title")}.size() > 0`,
  ];

  return createContentRules(root, {
    path: `/${collections.cards}/{cardId}`,
    isValid: root.isCard,
    onCreate: [...stamped, pieceExists(field<CardDocument>(incoming, "furnitureId"))],
    onUpdate: [...stamped, unchanged<CardDocument>("furnitureId")],
  });
};

/**
 * A sheet of text a piece keeps, such as a note in a filing cabinet. It's
 * written into a piece standing in the crib and stays in it, stamped with
 * who wrote it last and when.
 */
export const createSheetsRules = (root: RootFunctions): IFirestoreRulesModelConstructor => {
  const stamped = [
    `${field<SheetDocument>(incoming, "writtenBy")} == ${signedInUid}`,
    stampedNow<SheetDocument>("writtenAt"),
    `${field<SheetDocument>(incoming, "title")}.size() > 0`,
    opensSafely(field<SheetDocument>(incoming, "keptIn")),
  ];

  return createContentRules(root, {
    path: `/${collections.sheets}/{sheetId}`,
    isValid: root.isSheet,
    onCreate: [...stamped, pieceExists(field<SheetDocument>(incoming, "furnitureId"))],
    onUpdate: [...stamped, unchanged<SheetDocument>("furnitureId")],
  });
};
