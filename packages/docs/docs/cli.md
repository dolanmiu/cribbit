---
sidebar_position: 7
title: CLI
---

# CLI

The Cribbit CLI is the terminal version of Cribbit, built with [Ink](https://github.com/vadimdemedes/ink).
It is published to npm as [`cribbit`](https://www.npmjs.com/package/cribbit).

## Run it

You don't need to install it. Run it with `npx` in the checkout you want a critter for:

```bash
cd ~/code/my-project
npx cribbit
```

Or install it globally:

```bash
npm install --global cribbit
cribbit
```

The CLI needs Node.js 24.12 or newer.

:::note

The `cribbit` on npm is an early build, from before critters ran agents. Until the next release,
build it from the repository to use what this page describes: see
[Running your own build of the terminal](./developing.md#running-your-own-build-of-the-terminal).

:::

## What it does

1. **Signs in through your browser.** The first time, it opens Cribbit's sign-in page. Press
   **Continue with Google** there and the terminal is signed in as you. It stays signed in, so you
   do this once per computer.
2. **Opens your crib.** It's the same crib as the web app. If you don't have one yet, open
   [Cribbit](https://cribbit-app.web.app) once to make it. If you're in more than one, see
   [Choosing a crib](#choosing-a-crib).
3. **Moves a critter in for the checkout.** The first time you run it in a checkout, a critter named
   after the folder moves into the meadow. Running it anywhere inside that checkout finds the same
   critter.
4. **Runs the critter.** While the terminal is open, it runs the checkout's critter, and the
   terminal shows its needs as they change. Everyone in the crib sees it in the meadow, and the
   Crib page says it is in your terminal. Only this terminal can run it, since its agent works in
   this checkout. Press Ctrl+C to leave, and the critter waits for you to come back.
5. **Works through its tasks.** Give the critter a task and its agent does it in the checkout, one
   task at a time. The meadow shows the critter working, waiting on you, or done as it goes.

See [Running a crib](./running-a-crib.md) for how runners share a crib, how the terminal signs in,
and how tasks run.

## Choosing a crib

Someone in more than one crib, their own and some they've joined, says which the checkout's critter
belongs to with `--crib` and the crib's name:

```bash
cribbit --crib "Thistle Hollow" fix the flaky clock test
```

Once the critter has moved into a crib, the terminal finds it there, so `--crib` is only needed
the first time in each checkout. Without it, a checkout whose critter lives nowhere yet stops
and lists your cribs, with whose each is. Two cribs can share a name, since every crib starts as
Mossbell Meadow: then the list shows each one's id, which `--crib` takes too. The crib's owner can
rename it on the Crib page of the web app's Options.

## Give it a task

Say what you want done after `cribbit`, with or without quotes:

```bash
cribbit fix the flaky clock test
cribbit "tidy up the README"
```

The task joins the critter's queue, and the terminal keeps running to work through it. Run
`cribbit "…"` again in the same checkout, in another terminal, to queue more behind it. Anyone in
your crib can also give the critter work from the meadow: select it, open its **Tasks**, and type a
task there. While the terminal is open, it picks the task up in turn. The task
is the agent's whole prompt, so say it the way you'd ask a colleague. A task can be up to 200
characters. Each task the agent finishes earns the crib 10 acorns to spend on furniture (see
[Acorns](./the-meadow.md#acorns)).

When the agent wants to do something that needs your say-so, such as changing a file or running a
command, the terminal asks you, and the critter waits on you in the meadow:

```text
burrow wants to: Run the tests
$ npm test
[y] Allow  [a] Always allow  [n] Don't allow
```

Under the agent's own words for the step is what would actually run or change, taken from the step
itself: the command, the files it makes or changes, or the paths it touches. The agent's words can
say anything, so check that line before you allow it.

Press `y` to allow it once, `a` to allow that kind of thing for the rest of the task, or `n` to
refuse. You're offered only the answers the agent offers: an agent that offers no one-off yes is
never sent "always" in its place. Anyone in your crib can answer it from the meadow too: the
critter's card shows what the agent wants to do and what would run, with the same answers. Whichever answer lands
first is the one the agent gets, and the terminal says when it came from the meadow. Leaving with Ctrl+C stops the task under way. Its changes stay
in the checkout, and the task is marked failed rather than run again over them. A question left
unanswered by the stop is withdrawn, not refused, and the terminal says it stopped while asking.

While a task is under way, you can steer it from the terminal as anyone can from the meadow:

- **`t`** opens a line to tell the agent something, such as "use the v2 API instead". Enter sends
  it, and Esc drops it. While you type, the keys are the message's alone, so a `y` in it never
  answers a question. The agent stops the step it's on and carries on with your message in mind,
  and the terminal says "Told: …" once it's handed over. One message waits at a time, until the
  agent has it.
- **`s`**, then `s` again, stops the task in hand, as **Stop** in the meadow does. Its changes may
  be half made. Any other key after the first `s` carries on.
- **Tab**, with a crew, moves to the next crewmate at work. The line under the crew's work says
  whose work the keys steer.

If the agent says nothing for 10 minutes, the terminal says it may be stuck, and so does its critter
in the meadow. Nothing is stopped: press `s` twice to stop it, or let it carry on if you know it's
on a long build.

An agent says it's done whether or not it is, so when a task ends the terminal also measures what
it did with git, and the task's report starts with that: the commits it made (how many, the last
of them, and the files they change), and the files it left changed but not committed. You may be
working in the checkout too, so only files that changed while the task ran count as its own.

### Its own time

With no work to do, your critter [decides for itself](./the-meadow.md#a-critters-own-time) what to do
next, and the terminal says so: **Chose for itself: Watching the television.** Each choice is a call of
your agent, and so is each line of a chat, up to 20 a day for each critter. Change that, or turn it
off, on the critter's card. With `--no-chats` it never chooses a chat.

### Working to a schedule

A critter can work at set times without being asked, once you [give it a
schedule](./the-meadow.md#when-a-critter-works) on its card. The terminal keeps it while it's open:
it says **Time for its shift: …** as each one's work is queued. A shift that came round while the
terminal was closed starts when you open it, once.

### Taking a task back

Before and after each task in the checkout itself, the terminal keeps the checkout as it stands as
a checkpoint: a hidden git ref under `refs/cribbit/`, holding everything but what git ignores, made
without touching what you've staged. **Undo** on the task in the meadow then takes its changes
back, while the terminal is running (the desktop app keeps the same checkpoints for a checkout it
runs, and takes work back the same way):

- Each file the task changed goes back to how it was before it, and a file it made goes.
- Its commits go too: the branch moves back to where the task found it.
- A file someone changed after the task finished is left as it is, and named.
- Once someone has committed since, or moved to another branch, the work is theirs, and nothing is
  touched.

The checkpoints of the latest 20 tasks are kept, and a task's go once it's taken back, so work is
taken back once. A crewmate's work is on a branch of its own, apart from the checkout, so there's
nothing to take back there: delete its branch to drop it.

## Run a crew

One critter works through one task at a time. To have several tasks worked at once in the same
checkout, run a crew:

```bash
cribbit --crew 3
```

The checkout's own critter (say, **burrow**) is joined by **burrow 2** and **burrow 3**. Each is a
critter of its own in the meadow, with its own queue and its own agent, and they all work at once.
A crew can be up to 8 critters.

- **Where each one works:** the checkout's own critter works in the checkout itself, as always.
  The rest each do every task in a git worktree of its own, on a new branch from the checkout's
  latest commit (so not your uncommitted changes), named after the task
  (such as `cribbit/fix-the-flaky-test-1a2b3c4d`). So no two agents edit the same files, and none
  edits yours. Work sent back or tried again from the meadow carries on where its first try was
  done: on that try's branch, and in its worktree if that was kept, so the agent picks up what the
  last try left rather than starting beside it. Each agent is told to commit its work on its branch, and what it shares with
  the rest: the other worktrees and branches, the stash, and anything running on your computer,
  which it must leave alone, asking you instead. If your checkout changes branch while a crewmate
  works, or its worktree is removed from under it, its report says so.
- **When a task ends:** the worktree is removed only if git shows that nothing would be lost with
  it, and the branch keeps the work. The task's report starts by naming the branch, or the branch
  the agent moved to if it switched, with the commits the task made on it, as git shows them. A task that committed nothing leaves no branch. A worktree
  stays where it is, and the report says where and why, when it holds:
  - changes the agent didn't commit, including new files your git config hides from `git status`;
  - files git ignores, such as an `.env`, other than ones tools make again, such as
    `node_modules` and build output;
  - a merge, rebase or other operation left part-way through;
  - commits on a detached HEAD, which no branch holds.

  Work the agent stashed is in your checkout's stash list, since worktrees share it, and the report
  says so.

- **Setting each worktree up:** a new worktree has none of your installed dependencies or the
  config git ignores. A `.cribbit/worktrees.json` in the checkout sets each one up before its task,
  one crewmate at a time, since installs share caches:

  ```json
  {
    "copy": [".env", "apps/web/.env.local"],
    "setup": ["npm ci"],
    "startFrom": "remote"
  }
  ```

  - `copy` lists files or folders, from the checkout's top, to copy in. A copied file the agent
    leaves as it was doesn't keep the worktree from being tidied away.
  - `setup` lists commands to run in the worktree, one after another. One that fails fails the
    task with what it printed, and the worktree goes again. Each may take up to 20 minutes.
  - `startFrom` is `checkout` (the default: whatever your checkout has checked out) or `remote`
    (the default branch of `origin`, fetched first), so the work doesn't start from a half-done
    branch of yours.

  The file is read for each task, so a change applies to the next one. Commit it to share it.

- **Taking a task up again:** a task tried before carries on where the last try left it: in the
  worktree it kept, or on the branch it committed to.
- **Where worktrees live:** in Cribbit's settings folder (see [Settings](#settings)), under
  `worktrees`, never in the checkout.
- **Giving the crew work:** `cribbit --crew 3 "…"` gives the task to whichever crewmate has the
  least to do. In the meadow, give each crewmate work as you would any critter.
- **Questions:** when several agents ask at once, the terminal takes keys for the first one; the
  rest say what they want and wait their turn, and anyone can answer them in the meadow.

A crew needs a git checkout with at least one commit. Run with a smaller crew later, and the
crewmates past it wait in the meadow, with their queues, until a crew that large runs again. The
desktop app runs crews too: set each checkout's crew on its Crib page, under **Checkouts on this
computer**, and its crewmates keep their worktrees in the same folder as the terminal's.

## Agents

Cribbit doesn't talk to a model itself. It runs an agent that speaks the
[Agent Client Protocol](https://agentclientprotocol.com) (ACP), the open standard editors such as
Zed use, so any agent and any provider that has one works. The agent reads its own API key from
your environment, or uses one [you've added to Cribbit](#several-api-keys-each-with-a-quota). Either
way, the key never goes to the crib.

| Agent       | `--agent` | Key it reads                         | Started with                            |
| ----------- | --------- | ------------------------------------ | --------------------------------------- |
| Claude Code | `claude`  | `ANTHROPIC_API_KEY`                  | `@agentclientprotocol/claude-agent-acp` |
| Codex       | `codex`   | one you add, or its own sign-in      | `@agentclientprotocol/codex-acp`        |
| Gemini CLI  | `gemini`  | `GEMINI_API_KEY` or `GOOGLE_API_KEY` | `@google/gemini-cli --acp`              |
| Qwen Code   | `qwen`    | its own settings                     | `@qwen-code/qwen-code --acp`            |

Each is started with `npx`, so only the one you use is downloaded, the first time you use it.
Without `--agent`, the terminal uses the agent of the first key you've added, or else the first agent
in the table whose key is set. To choose one every time, set `CRIBBIT_AGENT` to its name instead.

- **Any other provider.** Qwen Code talks to any OpenAI-compatible API, such as DeepSeek,
  OpenRouter or a model running on your own computer. Set it up with its own settings, then run
  `cribbit --agent qwen`.
- **Any other ACP agent.** Set `CRIBBIT_AGENT_COMMAND` to the command that starts it, such as
  `goose acp`, and the terminal runs that instead of any in the table.
- **Codex and your shell's key.** Codex doesn't use an `OPENAI_API_KEY` set in your shell: it would
  have to save it as your own Codex sign-in. Add it to Cribbit instead, with
  `printenv OPENAI_API_KEY | cribbit keys add codex Work`, or sign in once with `codex login`.
- **Codex asks first.** Left alone, it would edit files unasked and have another agent approve the
  rest. So Cribbit always puts it in its `read-only` mode, where it asks you, even in a folder you've
  told your own Codex to trust, and doesn't start it if it can't. Codex ends its turn when you say no
  to an edit or a command, so that task stops there.
- **Signing in instead of a key.** An agent that needs signing in says so, and the task fails with
  that message. Sign in to the agent once on its own, then run the task again.
- **Another agent for one task.** A task given in the meadow, or queued by another critter's agent,
  may ask for an agent by name. The terminal starts that one for it instead, from the table, and
  says so: **Started with Qwen Code: Rename a variable**. It needs that agent's key too. A name it
  doesn't know, perhaps from a newer Cribbit, is left to your agent.
- **A question to look into.** A task that only looks, such as "why is the build slow?", never
  asks you to let its agent edit a file or run a command: the terminal says no for you, as
  **Not allowed, only looking: Run npm install**. An agent with a mode of its own for changing
  nothing, such as Codex's `read-only`, is put in it too.
- **A pull request.** A task that asks for one is done in a worktree on a branch of its own, even
  your own critter's, started from the remote's default branch, so the pull request holds only its
  work. Its agent is told to end by saying what it changed and why. Once it's done, the terminal
  pushes the branch to `origin` and opens a pull request with
  [`gh`](https://cli.github.com), as whoever `gh` is signed in as, with that as its description:
  **Opened a pull request for it: https://github.com/…/pull/7**. Work sent back or tried again is
  pushed to the pull request already open. If the agent committed nothing, `gh` isn't installed,
  or the push is refused, the report says so, and the branch keeps the work. In a crib that merges
  accepted work, the terminal merges the pull request once someone accepts the work, the
  repository's first way of merging in GitHub's order (a merge commit, squash, then rebase), and
  leaves its branch be: **Accepted: Tidy the README**, then **Merged its pull request:
  https://github.com/…/pull/7**, or why GitHub refused it.

When a task ends, the terminal says what it cost: **It took 12 min, 48k tokens, and $0.84.**
Tokens and money show only where the agent says them over ACP; time always shows.

Each task starts a fresh agent in the checkout and stops it when the task ends, so nothing from one
task carries into the next. Stopping an agent stops whatever it started too, such as a dev server or
a test watcher, even if the terminal itself is killed or crashes.

### How many agents work at once

Each checkout runs its own agent, and a crew runs one per crewmate, so a computer running several
can have many agents working together, each using memory, processor and API spend. To cap them,
run `cribbit agents limit 4`. From then on, at most four agents work at once on this computer,
across every terminal running there. A task past the limit stays queued, and its critter says
**Waiting its turn** until another agent's task ends. The limit applies from each runner's next
task, without restarting anything.

`cribbit agents` says what the limit is and how many agents are at work now, and
`cribbit agents limit off` lifts it. The limit is kept in `agents.json` beside the terminal's other
files, and each agent at work holds a turn in its `agent-turns` folder, named for the terminal
holding it. A terminal that ends without giving its turns back, such as one that crashed, frees
them as soon as another looks. Deciding what to do on its own time and chatting are short and don't take a turn. Nor does
[answering another critter](./crib-tools.md#asking-another-critter), since the agent that asked is
holding one, so one more agent than the limit may work for a moment. The desktop app keeps to the same limit, takes its turns from the same folder, and sets the limit under
**Agents at once** on its Crib page.

### Several API keys, each with a quota

Add your API keys to Cribbit to share the work between them and cap what each may be used for in a
month:

```sh
cribbit keys add claude Work      # asks for the key, without showing it
cribbit keys quota Work 20        # at most $20 a month
cribbit keys add claude Home
```

`cribbit keys` lists them in the order they're used, with how far through its quota each is:

```
API keys here, used in this order, and what each has been used for in December 2026:
  Work  Claude  $17.00 of $20.00, 85% (nearly gone)
  Home  Claude  $3.10, no quota
```

An agent uses its first key until that key's quota is gone, then the next. Once they're all used up,
its tasks stay queued, and the terminal says **Waiting for an API key**, until you raise a quota, add
a key, or the month ends. Its chats and other small calls stop too. It never falls back to your own
sign-in or a key in your shell, since that would spend what the quota was there to save. You're told
when a key passes 80% of its quota, and when it's gone. `cribbit keys first <name>` changes the order.

| Agent  | Keys can be added | Its quota is in                               |
| ------ | ----------------- | --------------------------------------------- |
| Claude | yes               | dollars, such as `20`                         |
| Gemini | yes               | tokens, such as `5M`, since it gives no price |
| Codex  | yes               | tokens, such as `5M`, since it gives no price |
| Qwen   | not yet           | it keeps its keys in its own settings         |

A quota is a guard against surprises, not a hard limit:

- **It can be overshot.** What a call costs is known only as it ends, so a quota stops the next call
  and never one under way. Several agents working at once can each go past it.
- **A call that doesn't say what it cost isn't counted**, such as one whose agent crashed.
  `cribbit keys` says how many there were.
- **Tokens aren't a price.** They include what your provider reads from its cache, which it charges
  less for. Codex also names each conversation with one small call that it doesn't report.
- **It only sees Cribbit's own use.** For a limit nothing can pass, set one with your provider too.

Keys are kept in `agent-keys.json` beside the terminal's other files, readable only by you, and as
plain text, as your shell's profile would hold them. The desktop app shares them, under **API keys**
on its Crib page. A Codex or Gemini key gets a settings folder of its own, in `agent-homes`, since
each otherwise uses whichever way in you last chose, so it doesn't see the settings in your own
`~/.codex` or `~/.gemini`. The key itself isn't kept there. `cribbit keys remove <name>` forgets a key here, but it works until you revoke it with
your provider.

### What your agents cost

`cribbit spending` adds up what the agents on this computer have cost this month: the total, then
the same split by agent, by API key if you've added any, by critter and by what each call was for,
the dearest first.
`cribbit spending 2026-11` looks back at another month.

```
What this computer's agents cost in December 2026
  34 calls: 1 h 20 min, 1.2M tokens, and $4.10

By agent
  Claude  30 calls: 1 h 8 min, 1.1M tokens, and $4.10
  Gemini  4 calls: 12 min and 96k tokens
```

It counts **every** call, not only tasks: what a critter does with its own time, its chats, its
answers to other critters, whether it takes a job, and working out its schedule. The terminals and
the desktop app write each call down as it ends, in a file for each month in the `spending` folder
beside the terminal's other files. It stays on this computer, readable only by you, and never goes
to the crib. Months are in UTC.

The numbers are what each agent says over ACP, so they're a close guide rather than a bill:

- Claude gives a price, while Codex and Gemini give tokens but no price. Any agent that crashes says
  nothing. A line under the total says how many calls it leaves out.
- An agent working through a subscription rather than an API key may still say what its work would
  have cost.
- Whatever else uses the same key, outside Cribbit, isn't counted. Your provider's own page has the
  whole of it.

## The crib's tools

Every task gives the agent Cribbit's own tools, as an [MCP](https://modelcontextprotocol.io)
server named `cribbit`. The terminal hosts it, and the agent reaches it through a small bridge it
starts for itself, so the tools act as whoever the terminal is signed in as and the agent needs no
Cribbit credentials of its own. See [Crib tools](./crib-tools.md) for each tool's inputs.

- **`list_furniture`** lists the furniture in the crib, with each piece's hooks: what it can show
  from outside the crib, and what it shows now.
- **`set_hook`** shows something on a hook, and records how the agent wired it up.
- **`leave_keepsake`** leaves a keepsake of the task in hand: something lasting the agent made,
  such as a file it saved, a Notion page, a database record or a pull request. The task's flower
  in the garden links to it.
- **`list_keepsakes`** lists what earlier tasks left, newest first, so an agent can find work done
  before wherever it was kept.
- **`read_board`** reads a kanban board whole: its columns, its swim lanes and every card, with
  who's on it. **`set_board`** lays out its columns and lanes, **`add_card`** adds a card to the
  bottom of a column, **`update_card`** changes or moves one and says who's on it, and
  **`remove_card`** takes one away.
- **`copy_board`** copies a board kept outside the crib, such as a Notion database, onto one of
  the crib's boards whole, recording where it's kept, how the agent copied it and how often to
  copy it again. **`keep_board_here`** stops copying it, so it's kept in the crib again.
- **`list_notes`** lists the filing cabinets' notes, **`read_note`** reads one whole,
  **`write_note`** files a note or rewrites one, and **`remove_note`** takes one away.
  **`copy_note`** files a copy of a page kept elsewhere, such as in Notion, the way `copy_board`
  copies a board, and **`keep_note_here`** stops copying it.
- **`read_whiteboard`** reads a whiteboard's diagrams and their Mermaid source,
  **`draw_diagram`** draws one or redraws it, and **`erase_diagram`** takes one away.
- **`list_critters`** lists the household's critters, what each is there for and what it has on.
  **`ask_critter`** walks over to one and asks it something, and **`queue_task`** gives one a task,
  so an agent can share a job out between checkouts.
- **`offer_job`** walks over to another critter and offers it a job working for the agent's own,
  which it can turn down, and **`end_job`** ends one. See
  [Managing other critters](./crib-tools.md#managing-other-critters).
- **`delegate`** gives a critter that works for the agent's own a part of the task in hand.
  **`tell_part`**, **`stop_part`** and **`send_back`** see it through. While a job is with the
  team, the terminal says **Shared out**, and who it's waiting for.

Some furniture has hooks. A calendar shows what's on today, a letterbox raises its flag while
letters wait, and a potted plant flowers while something goes well and wilts while it doesn't.
The agent fills them in with whatever else it can reach, such as a calendar, an inbox or a build,
so any tool you've given your agent can show up in the meadow. To wire one up, give a critter a
task such as `cribbit "show today's meetings on the calendar"`. Like any tool, the agent asks you
before it calls them.

To wire one up from the meadow, click the piece in Live mode: its card shows what each hook shows,
written out in full, and asks a critter with an agent to wire it up, as a task on its queue.

### Plugins

Anyone in your crib can give every critter's agent more tools, from the web app's **Options**,
on the **Plugins** page: paste a remote MCP server's address, such as
`https://mcp.linear.app/mcp`, and name it if you like. It must be `https`, or plain `http` only
for a server on your own computer (`localhost`, `127.0.0.1` or `[::1]`). Then say which piece of
furniture its tools are used at, such as the calendar for Google Calendar. Cribbit guesses from the
name, and you can choose another.

A critter walks to that piece before it uses each of the plugin's tools, and the tool waits until it's
there (see [Crib tools](./crib-tools.md#tools-wait-for-the-walk)). A crib with no such piece can't use
the plugin until someone buys one in Buy mode, and the terminal says so once. The bookshelf, filing
cabinet, workbench and letterbox are in every work yard already.

The crib keeps the list in its `plugins` collection, so every terminal reads the same one. Each
task's agent gets the plugins as they stand when the task starts, beside `cribbit`, so one added
while an agent works is there for its next task. Only the address and its piece are kept. The terminal
connects to the server and passes its tools on to the agent, so any agent can use one, whether or not
it can use remote servers itself. A server that can't be reached is left out of that task, and so is
one that needs you to sign in, such as Notion's, until someone signs in to it on this computer (see
below). The terminal says so either way.

#### Signing in to plugins

`cribbit plugins` lists the plugins of every crib you're in and which need signing in on this
computer. A sign-in belongs to the plugin's address, so one covers every crib that adds it. `cribbit
plugins sign-in Notion` signs in to one: it opens your browser at the plugin's own sign-in page,
as MCP's sign-in works (the terminal finds the plugin's sign-in server, registers itself there, and
signs in with PKCE), and the browser comes back to a port on this computer only. The terminal keeps
the tokens in `plugin-logins.json` in its settings folder, readable only by you, and never in the
crib: everyone signs in for themselves, on each computer whose agents use the plugin.

Before each task, the terminal connects to each plugin with its token, refreshing the token first
when it's about to run out. The agent never sees the token, only the plugin's tools. Cribbit signs in
rather than the agent, since an agent working through a task has no one to show a sign-in page to,
and so every agent gets the same plugins. A plugin that needs signing in and isn't is left out, and
the terminal says so once. `cribbit plugins sign-out Notion` forgets one sign-in, and `cribbit
sign-out` forgets them all. The desktop app uses the same sign-ins, from the same file.

### Keeping hooks current

While the terminal runs, it looks up each hook its critter wired up again when it's due, and
copies each board and note its critter copies from elsewhere: it queues the agent a task to do
so, as often as the agent said when it wired the hook up or copied the board or note, and at most
once an hour. **Each one is an agent's turn, which costs tokens** on whichever provider the agent
uses. Run `cribbit --no-refresh` to keep the terminal from asking, and the hooks, boards and notes
keep whatever they last showed until someone asks again.

### Chats

When its critter goes off for a chat on a social break, or [decides to](#its-own-time) with nothing
else to do, the terminal has it chat on the bench with another critter whose terminal is running, and
which is done with its work. Then the two agents
take turns: whenever it's its critter's turn, each terminal asks its own agent for the next line,
telling it what both critters finished lately and what's been said. The lines show over the
critters' heads in the meadow, and in the terminal as the agent says them.

**Every line is an agent's turn, which costs tokens**, so chats are kept small: six lines at most
(three for each agent), and a critter's social breaks start one at most every half an hour, whether
the crib is paused or playing. Each line is also one of the calls a critter
[may make in a day](./the-meadow.md#a-critters-own-time). Every critter in a crew chats, each from
its own calls. A chat is only talk: the agent works in an empty folder, gets none of the crib's tools, and
is refused anything it asks to do. Run `cribbit --no-chats` to keep the agent out of them; any chat
another critter starts with it then ends straight away, without its agent being asked.

## Commands

| Command                           | What it does                                                      |
| --------------------------------- | ----------------------------------------------------------------- |
| `cribbit`                         | Connects this checkout to your crib and runs its critter          |
| `cribbit <task>`                  | Gives the critter a task, then runs it                            |
| `cribbit --agent <name> …`        | Works with that agent rather than the first with a key            |
| `cribbit --crib <name> …`         | Runs the critter in that crib, for someone in more than one       |
| `cribbit --no-refresh …`          | Never looks wired-up furniture up again                           |
| `cribbit --no-chats …`            | Keeps the critter's agent out of chats on its breaks              |
| `cribbit --crew <n> …`            | Runs a crew of up to 8 critters at once, in git worktrees         |
| `cribbit sign-out`                | Signs this computer's terminal out of Cribbit, and every plugin   |
| `cribbit plugins`                 | Lists your cribs' plugins, and which need signing in              |
| `cribbit plugins sign-in <name>`  | Signs this computer in to a plugin, in your browser               |
| `cribbit plugins sign-out <name>` | Forgets this computer's sign-in to a plugin                       |
| `cribbit agents`                  | Says how many agents may work at once here, and how many are      |
| `cribbit agents limit <n>`        | Lets at most n agents work at once on this computer (or `off`)    |
| `cribbit keys`                    | Lists the API keys added here, and how much of each quota is used |
| `cribbit keys add <agent> <name>` | Adds an API key for an agent, asking for it without showing it    |
| `cribbit keys quota <name> <n>`   | Caps what a key is used for in a month, such as `20` (or `off`)   |
| `cribbit keys first <name>`       | Uses a key before that agent's others                             |
| `cribbit keys remove <name>`      | Forgets a key                                                     |
| `cribbit spending`                | Adds up what this computer's agents cost this month               |
| `cribbit spending <month>`        | Adds up another month's, such as `2026-11`                        |
| `cribbit mcp …`                   | Serves the crib's tools to an agent you wire up by hand           |
| `cribbit --help`                  | Shows how to use it                                               |

## Settings

The CLI keeps its session, this computer's id, its sign-ins to plugins (`plugin-logins.json`), how
many agents may work at once (`agents.json`), the API keys you've added (`agent-keys.json`) and what
its agents cost (`spending`), in `~/.config/cribbit`, or `$XDG_CONFIG_HOME/cribbit` when that's set, or `%APPDATA%\cribbit` on
Windows. Each file is readable only by you. These environment variables change what it does:

| Variable                | What it sets                                                | Default                       |
| ----------------------- | ----------------------------------------------------------- | ----------------------------- |
| `CRIBBIT_AGENT`         | The agent to work with: `claude`, `codex`, `gemini`, `qwen` | The first with a key set      |
| `CRIBBIT_AGENT_COMMAND` | A command that starts any other ACP agent                   | None                          |
| `CRIBBIT_CONFIG_DIR`    | Where the session, computer id and plugin sign-ins are kept | `~/.config/cribbit`           |
| `CRIBBIT_WEB_URL`       | The web app it signs in through                             | `https://cribbit-app.web.app` |

## Releases

Every [GitHub release](https://github.com/dolanmiu/cribbit/releases) publishes the CLI to npm, with
provenance, through npm trusted publishing.
