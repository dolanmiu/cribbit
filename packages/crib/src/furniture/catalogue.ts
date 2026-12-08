import type { AgentActivity, FurnitureKind, NeedKind } from "@cribbit/models";

/**
 * What a critter can do at a piece: an agent's step, such as reading at a
 * bookshelf, or seeing to a need, such as napping in a bed.
 */
export type FurnitureUse = { readonly activity: AgentActivity } | { readonly need: NeedKind };

/**
 * Which sides of a piece critters walk round. Most they walk all the way
 * round; one they sit or lie in, such as a bed or an armchair, is open at the
 * front so they can get in; and soft, low things, such as a rug, they walk
 * straight over.
 */
export type FurnitureBlocks = "all sides" | "back and sides" | "nothing";

/** Where in the shop a piece is found. */
export type ShopAisle = "work" | "home" | "garden";

/** One piece in the shop: what it is, the ground it takes, and what critters do there. */
export type FurnitureSpec = {
  readonly name: string;
  /** One line for the shop, saying what it's for. */
  readonly blurb: string;
  readonly aisle: ShopAisle;
  /** The ground it covers while facing +z: across, along x. */
  readonly width: number;
  /** The ground it covers while facing +z: front to back, along z. */
  readonly depth: number;
  readonly blocks: FurnitureBlocks;
  readonly uses: readonly FurnitureUse[];
};

/**
 * Everything the shop sells. Every runner and player reads the same
 * catalogue, so a piece means the same to all of them: the meadow draws it
 * and sends critters to it, and an agent can find it by what it's for.
 */
export const furnitureSpecs: Readonly<Record<FurnitureKind, FurnitureSpec>> = {
  bookshelf: {
    name: "Bookshelf",
    blurb: "Somewhere to read while an agent reads",
    aisle: "work",
    width: 0.95,
    depth: 0.35,
    blocks: "all sides",
    uses: [{ activity: "reading" }],
  },
  "filing-cabinet": {
    name: "Filing cabinet",
    blurb: "Somewhere to rummage while an agent searches",
    aisle: "work",
    width: 0.5,
    depth: 0.4,
    blocks: "all sides",
    uses: [{ activity: "searching" }],
  },
  workbench: {
    name: "Workbench",
    blurb: "Somewhere to tinker while an agent runs a command",
    aisle: "work",
    width: 0.9,
    depth: 0.5,
    blocks: "all sides",
    uses: [{ activity: "running" }],
  },
  letterbox: {
    name: "Letterbox",
    blurb: "Somewhere to post while an agent fetches from the web",
    aisle: "work",
    width: 0.25,
    depth: 0.35,
    blocks: "all sides",
    uses: [{ activity: "fetching" }],
  },
  bed: {
    name: "Bed",
    blurb: "A low bed for a nap",
    aisle: "home",
    width: 0.8,
    depth: 1.2,
    blocks: "back and sides",
    uses: [{ need: "energy" }],
  },
  "snack-table": {
    name: "Snack table",
    blurb: "A little table with a bowl of berries",
    aisle: "home",
    width: 0.6,
    depth: 0.6,
    blocks: "all sides",
    uses: [{ need: "hunger" }],
  },
  armchair: {
    name: "Armchair",
    blurb: "A deep chair to get cosy, or to think in",
    aisle: "home",
    width: 0.7,
    depth: 0.7,
    blocks: "back and sides",
    uses: [{ need: "comfort" }, { activity: "thinking" }],
  },
  bathtub: {
    name: "Bathtub",
    blurb: "A tub for a splash",
    aisle: "home",
    width: 1.1,
    depth: 0.6,
    blocks: "all sides",
    uses: [{ need: "hygiene" }],
  },
  "toy-chest": {
    name: "Toy chest",
    blurb: "A chest of toys to play with",
    aisle: "home",
    width: 0.7,
    depth: 0.45,
    blocks: "all sides",
    uses: [{ need: "fun" }],
  },
  "tea-table": {
    name: "Tea table",
    blurb: "A low table to gather round for a chat",
    aisle: "home",
    width: 0.8,
    depth: 0.8,
    blocks: "all sides",
    uses: [{ need: "social" }],
  },
  beanbag: {
    name: "Beanbag",
    blurb: "A squashy seat to sink into",
    aisle: "home",
    width: 0.6,
    depth: 0.6,
    blocks: "nothing",
    uses: [{ need: "comfort" }],
  },
  "potted-plant": {
    name: "Potted plant",
    blurb: "A leafy plant in a terracotta pot",
    aisle: "garden",
    width: 0.4,
    depth: 0.4,
    blocks: "all sides",
    uses: [],
  },
  rug: {
    name: "Rug",
    blurb: "A round rug to soften a room",
    aisle: "garden",
    width: 1.4,
    depth: 1,
    blocks: "nothing",
    uses: [],
  },
};
