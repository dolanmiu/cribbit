# Ink CLI

The CLI is a Node.js ESM executable rendered with Ink. It is one of a crib's
runners: it signs in, moves a critter in for the checkout it runs in, and runs
that critter with `@punktown/crib`, as a browser tab runs the household. Keep
terminal-specific input/output here and share only platform-neutral code
(`@punktown/crib`, `@punktown/models`). Do not import browser components or
Three.js into the CLI.

## Layout

- `Cli.tsx` is the entry point: it reads the command (`command.ts`), wires
  real services together, and redraws `TerminalScreen` with each step until
  the person leaves. Ctrl+C stops the task under way and the runner, so its
  critter is handed back at once.
- `terminalServices.ts` is what the terminal reaches outside itself.
  `terminalSession.ts` runs the terminal from start to finish as a list of
  `TerminalStep`s: sign in, choose the crib, move in, queue the task it was
  given, run. Someone can be in several cribs, so `crib/chooseCrib` picks the
  one `--town` names, their only one, or the one the checkout's critter
  already lives in, and otherwise stops at `whichCrib`, listing them, rather
  than guess. `punktown plugins` reads the plugins of every crib they're in,
  since a sign-in belongs to a plugin's address, not to a crib. Everything it reaches outside itself comes in as
  `TerminalServices`, so tests use fakes.
- `crew/` runs the checkout's crew (`--crew`, `crewOf` in `@punktown/crib`):
  `startCrewmate` (shared in `@punktown/crib/agents`, which the desktop app
  runs its crews with too) hosts the crib's tools for one critter and runs
  its task runner, and `worktreesOf` (shared in `@punktown/crib/agents`, reaching the
  computer through `terminalMachine`, which does each with Node) gives a
  crewmate's each task a git worktree under
  `configDir/worktrees/<home>`, on a branch of its own, removing it after
  only if git shows nothing would be lost (`leftBehind`: `git worktree
  remove` itself misses hidden untracked files, deletes ignored ones and
  drops detached commits). The crew's git commands for the checkout run
  one at a time (`oneAtATime`), since worktrees made at once can fail, and
  a task taken up again carries on in the worktree or on the branch its
  last try left. A checkout's `.punktown/worktrees.json` (`worktreeSetup`)
  sets each new worktree up first, one at a time: files to copy in,
  commands to run, and whether the work starts from the checkout or the
  remote's default branch. The brief names what a crewmate shares and must leave
  alone, and its report says if the checkout moved, or its worktree went,
  while it worked. Git runs, for the crew and for every agent, without the
  variables that point it at one repository (`home/gitEnvironment`), so a
  terminal started from a git hook can't send their work elsewhere. Each
  report starts with what git shows the task did (`gitFacts` in
  `@punktown/crib/agents`): the commits
  on each branch, and what was left uncommitted. The checkout's own critter
  has `checkoutPlace` for that, which measures the checkout and changes
  nothing, since it works in the checkout itself. `terminalSession` starts one crewmate per critter, on one
  runner with room for the whole crew. Work that asks for a pull request is
  done in a worktree even for the checkout's own critter (`ownPlace` in
  `crewmate`), from the remote's default branch, and the worktree's
  `deliver` pushes its branch and opens one with `gh` (`pullRequests`), or
  finds the one open already. `checkoutPlace` measures each task through the shared
  `checkoutPlaceOf`, which the desktop app uses too, and keeps a checkpoint of the
  checkout before and after each task (`checkpointsIn`, shared in
  `@punktown/crib/agents`: a commit of the whole working tree, made with a
  scratch index, under `refs/punktown/tasks/`), and `undoIn` takes a task's
  changes back from them when someone asks, only where nothing since would be
  lost, and the shared `mergeIn` merges accepted work's pull request with
  `gh`. They reach git and files through `terminalMachine`, and their tests
  live here, since they run real git.
- `agents/` is how the terminal starts an AI agent. Running a task with it is
  shared with the desktop app, in `@punktown/crib/agents` (`runAcpTask`,
  `createTaskRunner`, `knownAgents`), as a client of the Agent Client
  Protocol, so any ACP agent and provider works. `agentChoice` picks the agent
  from the environment and `--agent`, and `launchAgent` starts it in the
  checkout and talks ACP over its stdio. `agentProcess` starts each agent
  leading a process group of its own, as the desktop app does, so stopping
  it stops whatever it started too (`taskkill /T` on Windows, which has no
  groups), and ends every agent still running as the terminal itself goes,
  since its Ctrl+C or closing window no longer reaches them. A terminal
  killed outright runs none of that, so `agentKeeper` starts one small Node
  process per terminal, in a session of its own, told of each group over a
  pipe: when the pipe closes, however the terminal went, it ends every group
  still listed. `AgentTask` is the seam the rest of the CLI sees.
  `agentTurns` shares this computer's turns to run an agent between every
  runner on it (`turnsOnThisComputer`): a file per turn in the config
  folder's `agent-turns`, named for the process holding it, taken while a
  `counting` directory locks out the rest, up to `agents.json`'s `atOnce`
  (`punktown agents limit`, run by `agentsCommand`). A turn whose process has
  ended is freed by the next runner to count.
- `spending/` keeps what this computer's agents cost, for the shared
  `ledgerIn` (`@punktown/crib/spending`), in the config folder's `spending`, a
  file to a month that every runner here appends to, and `spendingCommand`
  adds one up for `punktown spending`.
- `keys/` keeps the API keys someone added, whole, in the config folder's
  `agent-keys.json`, which the desktop app shares. `keyFile` lists them
  without the keys themselves, and only `environmentWith` reads one, as its
  agent starts. `askSecret` takes a new one unseen or piped in, and never as
  an argument, which the shell would keep in its history.
- The crib's own tools for an agent live in `@punktown/crib/tools`, shared
  with the desktop app, and the terminal hosts them itself, over its own
  connection to the crib. `agents/toolsListener` listens on `127.0.0.1` for
  the bridge each task's agent starts (`toolsBridge`, run by the terminal's
  own Node), lets in only a connection that says its one-off token, and
  serves each one its own MCP server over a `lineTransport`;
  `terminalSession` hands the bridge to every task and stops listening as
  it stops. `mcp/serveCribTools` serves the same tools over stdio as
  `punktown mcp`, signed in from the terminal's own session, for anyone
  wiring PunkTown into an agent by hand.
- `account/` signs the terminal in. `startBrowserSignIn` listens on
  `127.0.0.1` for the web app's `/connect` page to post back Google's ID token,
  and `TerminalAccounts` signs in to Firebase with it. `fileSession` is the
  Firebase Auth persistence that keeps the session in a 0600 file.
- `home/checkout.ts` finds the checkout's top folder and this computer's id,
  kept in `configDir/machine-id`, which the desktop app reads too; its
  critter (home, name and species) comes from `checkoutCritter` in
  `@punktown/crib`.
- `crib/` is the terminal as a runner: `moveIn` (from `@punktown/crib/firestore`)
  writes the checkout's critter once, `runCrib` carries out `runnerDuties` for a
  `cli` runner offering only the checkout's home, and the shared
  `createTaskRunner` works through the critter's tasks with its agent while
  the terminal holds the critter, moving each task and the critter's status
  along together. It passes on the kind of each step the agent takes as the
  critter's `activity`, at most every `activityEverySeconds`, and hosts the
  crib's tools and the plugins' (`agents/toolsListener`), each of which waits
  for the critter to walk to where it's used. Between tasks it
  waits for the crib to show the last one over, then for any break the critter
  took (`onBreak`), looking again every couple of seconds while it's away.
  `hookRefresher` follows the crib's furniture, boards and notes for the
  crib's `createHookAsker` (`@punktown/crib/agents`), which keeps the hooks
  the critter wired up current: when one is due (`hooksDue`), it queues the
  agent a task to look it up again. Each is an agent's turn and costs
  tokens, so it asks at most once per hook per `everyMinutes`, only while
  this runner holds the critter, and not at all with `--no-refresh`. Each
  crewmate's `ownTime` has its agent decide what to do with nothing to, and
  chat with its neighbours, from the `chat` folder beside the terminal's
  files, up to the calls a day set on its card. `--no-chats` keeps it from
  choosing a chat and ends any it's drawn into. What it chose and its lines
  show among the agent's work, through the task runner's `note`. The desktop
  app runs both too.
- `ui/` is the Ink screen, a pure function of the current step, except
  `RunningScreen`, which keeps what the keys are doing to the work under
  way: telling an agent something or stopping its task (`steering.ts`, a
  pure reducer of each key), sent through the session's `steer`, which
  writes the same task fields the meadow does. `WorkPanel` shows the
  agent's work and asks the person before it acts, unless a message is
  being typed.

## Firebase

The CLI talks to the same Firebase project as the web app. `vite build` writes
the `VITE_FIREBASE_*` values in, from the environment or the web app's
`.env.local`, so the published package reads nothing at run time; the publish
workflow passes them from the repository's variables. `npm run dev` reads the
web app's `.env.local` too. To try it against the emulators, run
`npm run emulators`, the web app with `VITE_FIREBASE_EMULATORS=true`, and the
CLI with `VITE_FIREBASE_EMULATORS=true PUNKTOWN_WEB_URL=<web app URL>` and a
scratch `PUNKTOWN_CONFIG_DIR`.

`punktown mcp` writes only MCP to stdout; anything for a person goes to
stderr.

## Testing

Test the Ink screen with `ink-testing-library`, and the session against the
fake Firestore from `@punktown/crib/testing/fakeFirestore`. Test the ACP
client against an in-process agent made with the SDK's `agent()` builder, so
it speaks the real protocol without starting a model; tests never run a real
agent or spend an API key. The crib's tools are tested in `@punktown/crib`;
test the terminal's listener through the real bridge. CLI tests run in the
`node` environment (`// @vitest-environment node`), since they use real
sockets and files.

`e2e/` runs the terminal as people do, built, in a real git checkout,
against the Firebase emulators, with `e2e/scriptedAgent.ts` as its agent: an
ACP agent with a fixed plan, so no AI and no API key. The scripted agent asks
before it acts, commits, and starts programs that outlive it unless the
terminal stops them, and the tests check the checkout, its worktrees and every
process afterwards. `npm run test:e2e --workspace punktown` builds the
terminal into `e2e/dist` for the emulators' `demo-punktown` project, starts
the emulators, and runs them; it needs Java, and ports 8080 and 9099 free.
Add a test there for anything that only shows in a real process or real git.

## Publishing

The package is to be published to npm as `punktown`, so its workspace name is
`punktown` rather than `@punktown/cli`. Because it is published, it declares its
own runtime dependencies even when the root also declares them, and bundles the
workspace packages it imports. Publishing a GitHub release runs
`.github/workflows/npm-publish.yml`; bump `version` here to match the release
tag first.
