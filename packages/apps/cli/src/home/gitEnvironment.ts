/**
 * The variables that point git at one particular repository, as
 * `git rev-parse --local-env-vars` lists them. A terminal started from a git
 * hook, or from a shell that set `GIT_DIR`, passes them on, and every git
 * command under it then works on that repository, wherever it runs.
 */
const repositoryVariables = new Set([
  "GIT_ALTERNATE_OBJECT_DIRECTORIES",
  "GIT_CONFIG",
  "GIT_CONFIG_PARAMETERS",
  "GIT_CONFIG_COUNT",
  "GIT_OBJECT_DIRECTORY",
  "GIT_DIR",
  "GIT_WORK_TREE",
  "GIT_IMPLICIT_WORK_TREE",
  "GIT_GRAFT_FILE",
  "GIT_INDEX_FILE",
  "GIT_NO_REPLACE_OBJECTS",
  "GIT_REPLACE_REF_BASE",
  "GIT_PREFIX",
  "GIT_SHALLOW_FILE",
  "GIT_COMMON_DIR",
]);

/**
 * `environment` without anything that points git at a repository, so git
 * finds the repository from the folder it runs in: an agent's own worktree,
 * rather than the checkout the terminal was started from.
 */
export const withoutRepository = (environment: NodeJS.ProcessEnv): NodeJS.ProcessEnv =>
  Object.fromEntries(
    Object.entries(environment).filter(([name]) => !repositoryVariables.has(name.toUpperCase())),
  );
