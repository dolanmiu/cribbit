/**
 * Every collection's name, in one place, so the client, the rules and any
 * future server code cannot each spell a path their own way.
 */
export const collections = {
  users: "users",
  invites: "invites",
  cribs: "cribs",
  members: "members",
  plans: "plans",
  critters: "critters",
  briefs: "briefs",
  schedules: "schedules",
  freeWills: "freeWills",
  memories: "memories",
  tasks: "tasks",
  furniture: "furniture",
  hooks: "hooks",
  views: "views",
  viewReadings: "viewReadings",
  viewAsks: "viewAsks",
  keepsakes: "keepsakes",
  boards: "boards",
  cards: "cards",
  sheets: "sheets",
  plugins: "plugins",
  purses: "purses",
  tallies: "tallies",
  larder: "larder",
  meals: "meals",
  orders: "orders",
  tanks: "tanks",
  petSupplies: "petSupplies",
  plantings: "plantings",
  pets: "pets",
  chats: "chats",
  consults: "consults",
  hires: "hires",
  runners: "runners",
  leases: "leases",
  servers: "servers",
} as const;

/** The subcollections of a crib, which hold everything that happens inside it. */
export type CribCollection = (typeof collections)[
  | "members"
  | "plans"
  | "critters"
  | "briefs"
  | "schedules"
  | "freeWills"
  | "memories"
  | "tasks"
  | "furniture"
  | "hooks"
  | "views"
  | "viewReadings"
  | "viewAsks"
  | "keepsakes"
  | "boards"
  | "cards"
  | "sheets"
  | "plugins"
  | "purses"
  | "tallies"
  | "larder"
  | "meals"
  | "orders"
  | "tanks"
  | "petSupplies"
  | "plantings"
  | "pets"
  | "chats"
  | "consults"
  | "hires"
  | "runners"
  | "leases"];

export const userPath = (uid: string): string => {
  return `${collections.users}/${uid}`;
};

export const invitePath = (code: string): string => {
  return `${collections.invites}/${code}`;
};

export const cribPath = (cribId: string): string => {
  return `${collections.cribs}/${cribId}`;
};

export const serverPath = (serverId: string): string => {
  return `${collections.servers}/${serverId}`;
};

/** A collection inside a crib, or one document in it when `id` is given. */
export const cribChildPath = (cribId: string, collection: CribCollection, id?: string): string => {
  const path = `${cribPath(cribId)}/${collection}`;

  return id === undefined ? path : `${path}/${id}`;
};
