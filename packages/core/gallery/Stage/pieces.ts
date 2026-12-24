import type { SampleName } from "../useSampleView";

/** Where each piece stands in the picture of the meadow, as a share of its width and height. */
export const pieces: readonly {
  readonly name: SampleName;
  /** The furniture's name. */
  readonly label: string;
  /** What its view shows. */
  readonly shows: string;
  readonly x: number;
  readonly y: number;
}[] = [
  { name: "calendar", label: "Calendar", shows: "Calendar", x: 36.2, y: 34 },
  { name: "board", label: "Task board", shows: "Task board", x: 42, y: 38 },
  { name: "chat", label: "Letterbox", shows: "Chat", x: 48.5, y: 46 },
  { name: "inventory", label: "Filing cabinet", shows: "Database", x: 53, y: 51 },
  { name: "weather", label: "Bookshelf", shows: "Weather", x: 59, y: 55 },
  { name: "trains", label: "Whiteboard", shows: "Trains", x: 26, y: 44.5 },
  { name: "sales", label: "Workbench", shows: "Shop sales", x: 30, y: 57 },
];
