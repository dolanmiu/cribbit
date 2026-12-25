/**
 * How far a manager's agent goes in sharing a job out. Every part is an
 * agent's work, somebody's time and money, and its report is read by the
 * manager's agent when it comes in, so a job is split into a handful of parts
 * rather than dozens, and handed down only so many times.
 */
export const delegationSettings = {
  /** The longest instructions a part carries, beside its title. */
  instructionsLength: 4000,
  /** The most parts one job is split into, counting any sent back to be done again. */
  mostParts: 20,
  /** How many times work is handed down, from what a person asked for to its smallest part. */
  deepest: 4,
} as const;
