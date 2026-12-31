# Tauri desktop app

The Tauri shell intentionally reuses the Firebase web frontend rather than
forking the React UI. Rust host code belongs in `src-tauri`; frontend behaviour
belongs in `packages/apps/web` or `packages/core`.

`vite.config.ts` extends the web app's config, exported as `@punktown/web/vite`,
and serves that frontend on port 1420 with its own cache and `dist`. Keep it
apart from the web dev server on 5173 so both can run at once.

The window shows the web app, so the Rust side does only what a web view can't.
The window's own side of running checkouts lives in the web app
(`src/checkouts`, `src/desktop`).

- `src-tauri/src/sign_in` signs in through the person's browser, as the CLI
  does, because Google refuses sign-in inside an embedded web view. The
  `sign_in_through_browser` command listens on `127.0.0.1` (`listener.rs`),
  opens the web app's `/connect?…&app=desktop` page, and returns the ID token
  that page posts back, once `callback.rs` has checked its origin and one-off
  code. `reopen_browser_sign_in` reopens the waiting attempt's page. `SignIns`
  holds at most one attempt; starting another stops the last.
- `src-tauri/src/outside_links.rs` sends links that would open a new window
  (`target="_blank"`, such as a keepsake's) to the system browser, and never
  opens a second app window.
- `main.rs` makes the window from `tauri.conf.json` itself (`"create": false`),
  since a new-window handler can only be set on a window built in code.
- `tauri-plugin-notification` lends the window the web's `Notification`, which
  the meadow tells of waiting critters with (`src/notifications` in the web
  app). `tauri-plugin-http` lends it a `fetch` that goes through Rust, so it
  reaches the crib's plugins' servers and their sign-in servers, which send
  no CORS a web view needs (`desktopPlugins` in the web app).
  `capabilities/main.json` lets the window use both, any `http` or `https`
  address for the second, and is the window's only capability: everything
  else it asks of the app is the app's own commands, which every window may
  call.
- `src-tauri/src/plugin_logins.rs` reads and writes the terminal's
  `plugin-logins.json`, privately and whole, so the window hands agents the
  plugins this computer is signed in to, as the terminal does.
  `plugin_sign_in.rs` lets the Plugins page sign in to one:
  `listen_for_plugin_sign_in` listens on `127.0.0.1` for the browser to
  come back from the plugin's sign-in page with the window's one-off state,
  and hands what it brought back on a `Channel`.
- `src-tauri/src/agents` starts the agents behind the critters of this
  computer's checkouts. The window runs each task over ACP with the same
  `createTaskRunner` and `runAcpTask` the terminal uses (`@punktown/crib/agents`),
  but can't start a program, so `start_agent` starts the agent in the checkout
  (`process.rs`) and passes each line it writes back on a `Channel`,
  `send_to_agent` writes the window's lines to it, and `stop_agent` stops it.
  An agent leads a process group of its own, so stopping it (and closing the
  app) stops what it started too, such as the agent `npx` runs. An app that
  crashes or is killed runs none of that, so the first agent also starts a
  keeper (`keeper.rs`): the app's own binary, run with `--keep-agents`
  before Tauri starts (`main.rs`), told on its stdin of each group, which
  ends every group still listed once that stdin closes.
  `login_env.rs` asks the person's login shell for its environment once,
  since an app opened from the Dock has no `PATH` to `npx` and none of the API
  keys in their profile, and leaves out what points git at one repository
  (`GIT_DIR` and the like), as the terminal does.
- `src-tauri/src/agent_turns.rs` shares this computer's turns to run an
  agent with the terminal, in the same `agent-turns` folder and by the same
  rules (`agents/agentTurns` in the CLI), so one limit, `agents.json`'s
  `atOnce`, holds for both. `take_agent_turn` takes a turn if one is free,
  which the window asks again for while none is (`desktopTurns`),
  `give_agent_turn` gives one back, and `agents_at_once` and
  `set_agents_at_once` read and set the limit for the Crib page.
- `src-tauri/src/spending.rs` appends to and reads the terminal's `spending`
  folder, where each call of an agent on this computer is written down with
  what it cost (`desktopSpending` in the web app).
- `src-tauri/src/agent_keys.rs` keeps the terminal's `agent-keys.json`, the
  API keys someone added (`desktopKeys` in the web app). The window is never
  told a key it didn't just hand over: it names one to `start_agent`, which
  puts it in the agent's environment as the terminal's `environmentWith` does.
- `src-tauri/src/crib_tools` lets those agents reach the crib's tools,
  which the window hosts as the terminal does. Each agent starts a small
  bridge over stdio (`toolsBridge` in `@punktown/crib/tools`, run by the
  person's `node`, found on their login shell's `PATH` in `node.rs`), and
  the bridge connects to the door `open_crib_tools` opened on `127.0.0.1`
  (`door.rs`). A connection is let in only once it says the door's one-off
  token; each line it sends goes to the window on a `Channel`,
  `send_to_crib_tools` writes the window's replies back, and
  `close_crib_tools` (or closing the app) hangs up on every agent at once.
- `src-tauri/src/git.rs` runs `gh` (`run_gh`, telling one that isn't
  installed apart from what it said went wrong) and git in a checkout for the window (`run_git`),
  in the login shell's environment, so each task's report says what git
  shows it did, measured by `checkoutPlaceOf` from `@punktown/crib/agents`
  as the terminal measures it. With `src-tauri/src/files.rs` (`path_exists`,
  `read_text`, `copy_path`, `same_file`, `remove_file`) they're the window's
  `Machine` (`desktopMachine` in the web app), with which the shared
  `worktreesOf` keeps a worktree for work asking for a pull request, under
  `worktrees_folder` (`checkouts.rs`), beside the terminal's, and the shared
  `checkpointsIn` and `undoIn` keep checkpoints around each task in the
  checkout and take a task back, and `mergeIn` merges accepted work's pull
  request, as the terminal does. A worktree's
  setup commands run through `start_agent`, so they lead a process group of
  their own and the keeper knows of them.
- `src-tauri/src/checkouts.rs` gives the window this computer's id, read from
  the terminal's own `machine-id` file (or made there for it), so a checkout
  has one critter whichever runs it, and asks for a checkout with the native
  folder picker (`tauri-plugin-dialog`, used only from Rust), finding the
  checkout's top as the terminal does. `chat_folder` makes and names the
  empty `chat` folder beside the terminal's files, where the agents chat on
  the bench from.
- A build defines `VITE_PUNKTOWN_WEB_URL` (the public web app unless the
  environment names another) because the window's own address,
  `tauri://localhost`, opens nowhere else. Development leaves it out, so sign-in
  and invite links use the dev server on 1420.

Use `npm run dev --workspace @punktown/desktop` for desktop development.
Its `test` script runs the Rust tests with `cargo test`, so the root `npm test`
needs Rust too.
Building the desktop app requires the Rust toolchain and platform prerequisites
documented by Tauri.
