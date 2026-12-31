/**
 * Bounds shared by several documents, so the same kind of value is held to the
 * same size everywhere it is stored.
 */
export const limits = {
  /** Firebase Auth uids and Firestore document ids both fit in 128 characters. */
  id: 128,
  /** What a person or a critter is called. */
  name: 40,
  /** A task, said in a line, as someone asks a critter to do it. */
  title: 200,
  /** What someone tells an agent while it works, to change its course: a few sentences. */
  message: 500,
  /** What an agent asks to be allowed to do, in a line, as the agent put it. */
  action: 300,
  /** What would actually run or change if the agent is allowed: a command or a few paths. */
  detail: 600,
  /** A tool an agent uses, in words: where it's from and what it does. */
  tool: 120,
  /** Why a tool didn't work, short enough to say over a critter's head. */
  problem: 200,
  /** A display name copied from a sign-in provider, which may run longer than one chosen here. */
  displayName: 80,
  /** A profile photo URL from a sign-in provider. */
  url: 2048,
  /** The crib's clock counts minutes up from the day it was made and never wraps. */
  minute: 1_000_000_000,
  /** An IANA time zone name, the longest of which runs to about 30 characters. */
  timeZone: 64,
  /** How far from the origin anything on the ground can be, in world units. */
  ground: 1000,
  /** The highest storey a house can have, the ground's being 0. */
  storey: 5,
  /** What one of a piece's hooks shows, such as what's on today, in a line. */
  hookValue: 120,
  /** A coding agent PunkTown knows by name, such as `codex`. */
  agent: 32,
  /** The command that starts an agent, such as `npx -y @agentclientprotocol/codex-acp@2.18`. */
  launch: 300,
  /** What an agent says it did when it finishes a task: a few short paragraphs. */
  report: 2000,
  /** How an agent wired a hook up, said in a sentence or two. */
  wiring: 300,
  /** Who a critter is and what it does, as its agent's system prompt: a page or two. */
  brief: 8000,
  /** The most critters one runner offers to run at once. */
  capacity: 100,
} as const;
