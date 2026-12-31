import type { FurnitureKind, NeedKind } from "@punktown/models";

import type { Keeping } from "../food/groceries";
import { bathroomSpecs } from "./bathroomSpecs";
import type { HookSpec } from "./hooks";
import { kitchenSpecs } from "./kitchenSpecs";
import { playSpecs } from "./playSpecs";
import { inFront, inside } from "./seats";
import { tankSpecs } from "./tankSpecs";
import { treasureSpecs } from "./treasureSpecs";

/**
 * What a piece does as a critter makes a meal at it: taking out what goes in
 * it, chopping or mixing, cooking on the hob, in the oven or the microwave,
 * plating up and eating standing at a counter, eating sat at a table, or
 * washing up after.
 */
export type KitchenStep =
  | "fetch"
  | "chop"
  | "mix"
  | "hob"
  | "oven"
  | "microwave"
  | "serve"
  | "dine"
  | "wash";

/**
 * What a critter washing does at a bathroom piece: washes in the shower or
 * the bath, dries off at the towel rail, and brushes its teeth at the basin.
 */
export type BathroomStep = "shower" | "bath" | "dry" | "teeth";

/**
 * What a critter can do at a piece for itself: see to a need, such as napping
 * in a bed, or take a step of making a meal or a wash, such as cooking on the
 * stove. What its agent does there is the piece's `tools`.
 */
export type FurnitureUse =
  | { readonly need: NeedKind }
  | { readonly kitchen: KitchenStep }
  | { readonly bathroom: BathroomStep };

/**
 * Which sides of a piece critters walk round. Most they walk all the way
 * round; one they sit or lie in, such as a bed or an armchair, is open at the
 * front so they can get in; and soft, low things, such as a rug, they walk
 * straight over.
 */
export type FurnitureBlocks = "all sides" | "back and sides" | "nothing";

/**
 * Where a critter using a piece stands, sits or lies, in the piece's own
 * frame: across along x and forward along z, with its front facing +z.
 */
export type FurnitureSeat = {
  readonly x: number;
  readonly z: number;
  /** Which way the critter faces, in radians from +z: a half turn faces back into the piece. */
  readonly facing: number;
  /** How high off the ground it sits, on a seat or in a bed, or how far below it, swimming in a sunken pool. */
  readonly rise: number;
};

/**
 * What a piece keeps inside the crib for agents to read and write, beyond
 * what its hooks show: a kanban board keeps cards, a filing cabinet keeps
 * notes, and a whiteboard keeps diagrams.
 */
export type FurnitureKeeps = "board" | "notes" | "diagrams";

/** Where in the catalogue a piece is found: the shop's aisles, or among the treasures. */
export type CatalogueAisle =
  | "work"
  | "home"
  | "kitchen"
  | "bathroom"
  | "play"
  | "tanks"
  | "garden"
  | "treasures";

/**
 * The life a tank keeps, which someone has to tend: an aquarium's fish, fed
 * and kept in clean water, or a terrarium's plants, misted and kept behind
 * clean glass.
 */
export type Habitat = "aquarium" | "terrarium";

/** The food a piece keeps for the household: which way, and how much it has room for. */
export type FurnitureHolds = { readonly keeping: Keeping; readonly room: number };

/** One piece in the catalogue: what it is, the ground it takes, and what critters do there. */
export type FurnitureSpec = {
  readonly name: string;
  /** One line for the catalogue, saying what it's for. */
  readonly blurb: string;
  readonly aisle: CatalogueAisle;
  /** The ground it covers while facing +z: across, along x. */
  readonly width: number;
  /** The ground it covers while facing +z: front to back, along z. */
  readonly depth: number;
  readonly blocks: FurnitureBlocks;
  readonly uses: readonly FurnitureUse[];
  /** Where critters using it go, one each, the first free one first. */
  readonly seats: readonly FurnitureSeat[];
  /** What it can show from outside the crib, once an agent wires it up. */
  readonly hooks: readonly HookSpec[];
  /**
   * Whose tools a critter uses here, in words, for a piece plugins can belong
   * to (`pluginPieces`). Its agent has those tools only while there's
   * somewhere to use them: this piece, or the work yard's own.
   */
  readonly tools?: string;
  /** What it keeps for agents, through the crib's tools, if anything. */
  readonly keeps?: FurnitureKeeps;
  /** The groceries it keeps for the household, if any: a fridge's, a freezer's or a pantry's. */
  readonly holds?: FurnitureHolds;
  /** The life it keeps, if it's a tank: fish or plants for someone to tend. */
  readonly habitat?: Habitat;
};

/**
 * Everything there is to buy, and every treasure there is to find. Every
 * runner and player reads the same catalogue, so a piece means the same to
 * all of them: the meadow draws it and sends critters to it, and an agent can
 * find it by what it's for.
 */
export const furnitureSpecs: Readonly<Record<FurnitureKind, FurnitureSpec>> = {
  bookshelf: {
    name: "Bookshelf",
    blurb: "Where critters look things up, with plugins for reading and research",
    aisle: "work",
    width: 0.95,
    depth: 0.35,
    blocks: "all sides",
    uses: [],
    seats: inFront(0.55, [-0.25, 0.25]),
    hooks: [],
    tools: "reading and research",
  },
  "filing-cabinet": {
    name: "Filing cabinet",
    blurb: "Notes agents file and read, with plugins for documents and files",
    aisle: "work",
    width: 0.5,
    depth: 0.4,
    blocks: "all sides",
    uses: [],
    seats: inFront(0.55),
    hooks: [],
    tools: "documents, notes and files",
    keeps: "notes",
  },
  workbench: {
    name: "Workbench",
    blurb: "Where critters make things, with plugins for code and automation",
    aisle: "work",
    width: 0.9,
    depth: 0.5,
    blocks: "all sides",
    uses: [],
    seats: inFront(0.6, [-0.22, 0.22]),
    hooks: [],
    tools: "code and automation",
  },
  letterbox: {
    name: "Letterbox",
    blurb: "Where critters send and fetch, with plugins for email and messages",
    aisle: "work",
    width: 0.25,
    depth: 0.35,
    blocks: "all sides",
    uses: [],
    seats: inFront(0.55),
    tools: "email, messages and the rest of the web",
    hooks: [
      {
        key: "unread",
        label: "Letters waiting",
        kind: "count",
        hint: "How many unread emails or messages are waiting, from an inbox such as Gmail or Outlook",
      },
    ],
  },
  calendar: {
    name: "Calendar",
    blurb: "What's on today, with plugins for calendars and bookings",
    aisle: "work",
    width: 0.55,
    depth: 0.3,
    blocks: "all sides",
    uses: [],
    seats: inFront(0.5),
    tools: "calendars and bookings",
    hooks: [
      {
        key: "today",
        label: "What's on today",
        kind: "text",
        hint: "Today's events in a short line, from a calendar such as Google Calendar, Outlook or Notion",
      },
    ],
  },
  "kanban-board": {
    name: "Kanban board",
    blurb: "A board of cards in columns, for agents to keep track of work",
    aisle: "work",
    width: 1.1,
    depth: 0.3,
    blocks: "all sides",
    uses: [],
    seats: inFront(0.5, [-0.3, 0.3]),
    hooks: [],
    tools: "tasks and projects",
    keeps: "board",
  },
  whiteboard: {
    name: "Whiteboard",
    blurb: "A board agents draw diagrams on, for everyone to see",
    aisle: "work",
    width: 1.1,
    depth: 0.3,
    blocks: "all sides",
    uses: [],
    seats: inFront(0.5, [-0.3, 0.3]),
    hooks: [],
    tools: "drawing and design",
    keeps: "diagrams",
  },
  bed: {
    name: "Bed",
    blurb: "A low bed for a nap",
    aisle: "home",
    width: 0.8,
    depth: 1.2,
    blocks: "back and sides",
    uses: [{ need: "energy" }],
    seats: inside(0.2),
    hooks: [],
  },
  "snack-table": {
    name: "Snack table",
    blurb: "A little table with a bowl of berries",
    aisle: "home",
    width: 0.6,
    depth: 0.6,
    blocks: "all sides",
    uses: [{ need: "hunger" }],
    seats: [...inFront(0.65), { x: 0.65, z: 0, facing: -Math.PI / 2, rise: 0 }],
    hooks: [],
  },
  armchair: {
    name: "Armchair",
    blurb: "A deep chair to get cosy in",
    aisle: "home",
    width: 0.7,
    depth: 0.7,
    blocks: "back and sides",
    uses: [{ need: "comfort" }],
    seats: inside(0.22),
    hooks: [],
  },
  "tea-table": {
    name: "Tea table",
    blurb: "A low table to gather round for a chat",
    aisle: "home",
    width: 0.8,
    depth: 0.8,
    blocks: "all sides",
    uses: [{ need: "social" }],
    seats: [
      ...inFront(0.75),
      { x: 0.75, z: 0, facing: -Math.PI / 2, rise: 0 },
      { x: -0.75, z: 0, facing: Math.PI / 2, rise: 0 },
    ],
    hooks: [],
  },
  sofa: {
    name: "Sofa",
    blurb: "A squashy sofa for two, to put your feet up or watch the television from",
    aisle: "home",
    width: 1.5,
    depth: 0.75,
    blocks: "back and sides",
    uses: [{ need: "comfort" }],
    seats: [-0.36, 0.36].map((x) => ({ x, z: 0.05, facing: 0, rise: 0.22 })),
    hooks: [],
  },
  beanbag: {
    name: "Beanbag",
    blurb: "A squashy seat to sink into",
    aisle: "home",
    width: 0.6,
    depth: 0.6,
    blocks: "nothing",
    uses: [{ need: "comfort" }],
    seats: inside(0.14),
    hooks: [],
  },
  "potted-plant": {
    name: "Potted plant",
    blurb: "A leafy plant in a terracotta pot",
    aisle: "garden",
    width: 0.4,
    depth: 0.4,
    blocks: "all sides",
    uses: [],
    seats: inFront(0.55),
    hooks: [
      {
        key: "health",
        label: "How it's growing",
        kind: "level",
        hint: "How well something the household cares about is going, from 0 to 100, such as a build's pass rate or progress towards a goal",
      },
    ],
  },
  rug: {
    name: "Rug",
    blurb: "A round rug to soften a room",
    aisle: "garden",
    width: 1.4,
    depth: 1,
    blocks: "nothing",
    uses: [],
    seats: [],
    hooks: [],
  },
  ...kitchenSpecs,
  ...bathroomSpecs,
  ...playSpecs,
  ...tankSpecs,
  ...treasureSpecs,
};
