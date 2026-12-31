import type { PluginPiece } from "@punktown/models";

import type { SourceAnswers } from "../readView";
import type { ViewDraft } from "../viewSpec";
import { boardAnswers, boardSpec } from "./boardView.test-utils";
import { calendarAnswers, calendarSpec } from "./calendarView.test-utils";
import { chatAnswers, chatSpec } from "./chatView.test-utils";
import { salesAnswers, salesSpec } from "./salesView.test-utils";
import { tableAnswers, tableSpec } from "./tableView.test-utils";
import { trainsAnswers, trainsSpec } from "./trainsView.test-utils";
import { weatherAnswers, weatherSpec } from "./weatherView.test-utils";

/** A made-up service at a piece of furniture, and the view an agent would build of it. */
export type SampleView = {
  readonly piece: PluginPiece;
  readonly spec: ViewDraft;
  /** What the service answers at `now`, in the shape the real one sends. */
  readonly answers: (now: Date) => SourceAnswers;
};

/**
 * One view of each kind of service PunkTown's views are meant for, so the
 * recipes, the reader and the components are all held to answers as awkward
 * as real ones. Every name and number in them is made up.
 */
export const sampleViews = {
  calendar: { piece: "calendar", spec: calendarSpec, answers: calendarAnswers },
  board: { piece: "kanban-board", spec: boardSpec, answers: boardAnswers },
  sales: { piece: "workbench", spec: salesSpec, answers: salesAnswers },
  inventory: { piece: "filing-cabinet", spec: tableSpec, answers: tableAnswers },
  chat: { piece: "letterbox", spec: chatSpec, answers: chatAnswers },
  trains: { piece: "whiteboard", spec: trainsSpec, answers: trainsAnswers },
  weather: { piece: "bookshelf", spec: weatherSpec, answers: weatherAnswers },
} as const satisfies Record<string, SampleView>;

export { chatPage } from "./chatView.test-utils";
