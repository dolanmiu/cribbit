/**
 * Where an agent does one task when it isn't the checkout itself, such as a
 * git worktree of its own, so several agents can work on one checkout at once.
 */
export type Workplace = {
  readonly cwd: string;
  /** What the agent is told of where it works, ahead of the task. */
  readonly brief: string;
  /**
   * Tidies the place away once the task is over, and says where its work
   * was left, for whoever looks it over; `null` when it left nothing.
   */
  readonly leave: () => Promise<string | null>;
};

/** Makes the place an agent does a task in, from the task's id and title. */
export type Workplaces = (task: {
  readonly id: string;
  readonly title: string;
}) => Promise<Workplace>;
