---
sidebar_position: 8
title: Crib tools
---

# Crib tools

Every task's agent gets PunkTown's own tools, as an [MCP](https://modelcontextprotocol.io) server
named `punktown`. Whatever runs the critter, the terminal or the desktop app, hosts the tools
itself, and the agent reaches them through a few lines of Node it starts over stdio, which connect
to the runner on `127.0.0.1` with a one-off token. The tools act as whoever runs the critter, so
the agent needs no PunkTown credentials of its own. The runner starts the agent with them already
set up; this page is for anyone curious what the agent sees, or wiring PunkTown into an agent by
hand, which `punktown mcp --crib <id> --critter <id>` serves the same tools for, as whoever the
terminal is signed in as.

Every tool answers in a line of text, or JSON for what it reads. When something can't be done, the
answer is marked as an error and says why in a sentence the agent can act on, such as "Name which
board with furniture_id: kanban-1, kanban-2." Wherever a tool takes `furniture_id` and the crib has
only one piece of that kind, it can be left out.

Like any tool, the agent asks you before it calls one, unless you've told it it may.

## Tools wait for the walk

A critter is the only way its agent can act on the crib. A tool that works at a piece sends the
critter there in the meadow, and **waits until it arrives** before it does anything: at the kanban
board it reads or moves cards on, the filing cabinet it files a note in, the whiteboard it draws on,
or the calendar or potted plant it shows something on. `queue_task` pins the task to the work yard's
task board, and `leave_keepsake` leaves it in the out-tray. So a tool takes a few seconds more than
its work does, and furniture nearer the desks makes for quicker work.

- A critter does one thing at a time. Tools an agent calls together are done one after another, and
  a question for you waits its turn too.
- It stays by the piece a couple of seconds, since the next tool is often used there, then walks
  back to its desk, where it is while its agent thinks. A tool called on the way turns it round.
- When a tool fails, the agent gets the error, and the critter says why in a speech bubble, which
  anyone in the crib can read, until its next tool.
- With no such piece in the crib, or no way to it, the tool isn't used, and the agent hears why.
- With no task under way, its critter is off resting, and no tool that needs a walk works.

Tools that only look across the crib, such as `list_furniture`, `list_notes`, `list_critters` and
`list_keepsakes`, need no walk. The same goes for [plugins](./cli.md#plugins): each of a plugin's
tools is used at the piece chosen for it. `punktown mcp`, which serves an agent wired up by hand,
walks no critter anywhere, so its tools work at once.

`ask_critter` and `offer_job` walk to a critter rather than a piece: see
[Asking another critter](#asking-another-critter) and
[Managing other critters](#managing-other-critters).

## Furniture and hooks

Some furniture shows things from outside the crib, on its **hooks**. See
[Furniture](./furniture.md) for which pieces have which.

### `list_furniture`

Lists the furniture in the crib, with each piece's id, its hooks (what kind of value each takes,
where it might come from, what it shows now and how it was wired up) and what it keeps, if
anything: `board`, `notes` or `diagrams`. Read-only.

### `set_hook`

Shows a value on one of a piece's hooks, and records how the agent wired it up so anyone can see
where it comes from and it can be looked up again.

| Input           | Type             | What it is                                                           |
| --------------- | ---------------- | -------------------------------------------------------------------- |
| `furniture_id`  | string           | The piece's id, from `list_furniture`                                |
| `hook`          | string           | Which of the piece's hooks, such as `today`                          |
| `value`         | string or number | What it should show now                                              |
| `wiring`        | string           | How the agent wired it up, so it can be done again the same way      |
| `every_minutes` | integer, if any  | How often to look it up again: 0 for only when asked, or 60 to 10080 |

A **text** hook takes a short line, a **count** hook a whole number, and a **level** hook a whole
number from 0 to 100.

## Views

A [view](./views.md) shows what a plugin holds on a piece of furniture. The agent builds it once, as
a recipe, and the runner reads it from then on with no agent.

### `view_guide`

Says how to build a view for one piece: what a recipe is, what each kind of block draws and the
fields it wants, and an example. Read-only.

### `read_view`

Gives a piece's view as it stands: what it was asked to show, its recipe and what went wrong if it
couldn't be read, for mending it. Read-only.

### `show_view`

Puts a view up on a piece, in place of any it had. It's read for real first. If that fails, nothing
changes, and the agent is told why and shown the start of what the service answered.

| Input          | Type   | What it is                                               |
| -------------- | ------ | -------------------------------------------------------- |
| `furniture_id` | string | The piece's id, from `list_furniture`                    |
| `asked`        | string | What it was asked to show, for building it again by      |
| `view`         | object | The recipe: `title`, `everyMinutes`, `sources`, `blocks` |

`punktown mcp` doesn't serve these three, since it reads no plugins of its own.

## Keepsakes

### `leave_keepsake`

Leaves a keepsake of the task in hand: something lasting the agent made, such as a file it saved,
a Notion page, a database record or a pull request. The task's flower in the garden links to it.

| Input   | Type   | What it is                                             |
| ------- | ------ | ------------------------------------------------------ |
| `title` | string | What it is, in a line, such as "Q3 roadmap in Notion"  |
| `where` | string | Its web address (`https://…`), or the file's full path |

### `list_keepsakes`

Lists what earlier tasks left behind, newest first, with where each is kept, so an agent can find
work done before. Read-only.

## Kanban boards

A board has 1 to 6 columns and up to 6 swim lanes, each named in 1 to 40 characters, and holds up
to 100 cards. A card's title is a line (up to 200 characters) and its note up to 1,000.

### `read_board`

Reads a board whole: its columns, its swim lanes, every card top to bottom with its id and who's on
it (`"you"`, another critter's id, or `null`), and `kept_in` if it's a copy of a board kept
elsewhere. Read-only.

| Input          | Type           | What it is     |
| -------------- | -------------- | -------------- |
| `furniture_id` | string, if any | The board's id |

### `set_board`

Lays out a board's columns, left to right, and its swim lanes, top to bottom. It refuses a layout
that would leave cards in a column or lane it takes away: move them first.

| Input          | Type                    | What it is                    |
| -------------- | ----------------------- | ----------------------------- |
| `furniture_id` | string                  | The board's id                |
| `columns`      | list of strings         | The columns, left to right    |
| `lanes`        | list of strings, if any | The swim lanes, top to bottom |

### `add_card`

Adds a card to the bottom of a column: the first column and lane unless the agent names others.

| Input          | Type            | What it is                 |
| -------------- | --------------- | -------------------------- |
| `furniture_id` | string, if any  | The board's id             |
| `title`        | string          | The work, in a line        |
| `note`         | string, if any  | Anything more about it     |
| `column`       | string, if any  | Which column, by name      |
| `lane`         | string, if any  | Which swim lane, by name   |
| `take`         | boolean, if any | Whether the agent is on it |

### `update_card`

Changes a card's title or note, moves it to another column or lane (to the bottom), or says who's
on it. Anything left out stays the same.

| Input      | Type                         | What it is                       |
| ---------- | ---------------------------- | -------------------------------- |
| `card_id`  | string                       | The card's id, from `read_board` |
| `title`    | string, if any               | Its new title                    |
| `note`     | string, if any               | Its new note                     |
| `column`   | string, if any               | The column to move it to         |
| `lane`     | string, if any               | The swim lane to move it to      |
| `taken_by` | `"me"` or `"nobody"`, if any | Who's on it                      |

### `remove_card`

Takes a card off its board for good. To mark work finished, move it to the last column instead.

| Input     | Type   | What it is                       |
| --------- | ------ | -------------------------------- |
| `card_id` | string | The card's id, from `read_board` |

### `copy_board`

Copies a board kept outside the crib, such as a Notion database, onto one of the crib's boards,
replacing everything it held in one write. The agent reads the board where it's kept with its other
tools first. Once copied, the board is changed where it's kept and copied again; the tools above
turn changes to it away, saying so.

| Input           | Type                    | What it is                                                                                                                          |
| --------------- | ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `furniture_id`  | string, if any          | The board's id                                                                                                                      |
| `where`         | string                  | Its web address where it's kept, `http://` or `https://`                                                                            |
| `wiring`        | string                  | How the agent copied it, so it can be copied again the same way                                                                     |
| `every_minutes` | integer, if any         | How often to copy it again: 0 for only when asked, or 60 to 10080                                                                   |
| `columns`       | list of strings         | Its columns, left to right                                                                                                          |
| `lanes`         | list of strings, if any | Its swim lanes, top to bottom                                                                                                       |
| `cards`         | list                    | Every card, top to bottom within its column: `title`, and if any `note`, `column`, `lane`, and `yours` (whether the agent is on it) |

### `keep_board_here`

Stops copying a board from where it was kept. It keeps its cards, and from then on is changed with
the board tools here.

| Input          | Type           | What it is     |
| -------------- | -------------- | -------------- |
| `furniture_id` | string, if any | The board's id |

## Filing cabinets

A note is a title (up to 200 characters) and up to 20,000 characters of text, in Markdown. A
cabinet holds up to 50.

### `list_notes`

Lists the notes in the crib's filing cabinets: each one's id, its cabinet, its title, how many
characters it runs to, and `kept_in` if it's a copy. Read-only.

| Input          | Type           | What it is                       |
| -------------- | -------------- | -------------------------------- |
| `furniture_id` | string, if any | Only this filing cabinet's notes |

### `read_note`

Reads one note whole: its title, its text and `kept_in`. Read-only.

| Input     | Type   | What it is                       |
| --------- | ------ | -------------------------------- |
| `note_id` | string | The note's id, from `list_notes` |

### `write_note`

Files a new note, or rewrites one whole by its id. It turns away a rewrite of a note copied from
elsewhere: that's changed where it's kept, then copied again.

| Input          | Type           | What it is                                        |
| -------------- | -------------- | ------------------------------------------------- |
| `note_id`      | string, if any | The note to rewrite; left out, a new one is filed |
| `furniture_id` | string, if any | The filing cabinet's id                           |
| `title`        | string         | What it's called, in a line                       |
| `text`         | string         | What it says, in Markdown                         |

### `copy_note`

Files a copy of a page kept outside the crib, such as a Notion page, or copies it again over its
old copy.

| Input           | Type            | What it is                                    |
| --------------- | --------------- | --------------------------------------------- |
| `note_id`       | string, if any  | Its old copy, to copy over                    |
| `furniture_id`  | string, if any  | The filing cabinet's id                       |
| `title`         | string          | What it's called, in a line                   |
| `text`          | string          | What it says, in Markdown                     |
| `where`         | string          | Its web address where it's kept               |
| `wiring`        | string          | How the agent copied it                       |
| `every_minutes` | integer, if any | How often to copy it again: 0, or 60 to 10080 |

### `keep_note_here`

Stops copying a note from where it was kept. It keeps what it says, and from then on is rewritten
with `write_note`.

| Input     | Type   | What it is    |
| --------- | ------ | ------------- |
| `note_id` | string | The note's id |

### `remove_note`

Takes a note away for good.

| Input     | Type   | What it is    |
| --------- | ------ | ------------- |
| `note_id` | string | The note's id |

## Memory

Each task starts a new agent, which knows nothing the earlier ones learned. So every task's prompt
ends by asking its agent to read what its critter remembers as it starts, and to keep what a later
task would want to know as it ends, such as how the checkout builds and tests, or what it tried and
ruled out. It's the critter's own, so it needs no furniture, and using it takes the critter nowhere.
Anyone in the crib can read it on the critter's card, under **Memory**, and only the person whose
computer runs the critter, or its agent, can change it. See
[What a critter remembers](./the-meadow.md#what-a-critter-remembers).

Critters used to keep their memories as notes in a filing cabinet. The first time a critter runs on
a newer PunkTown, its memory moves out of the cabinet to be its own.

### `read_memory`

Reads what the critter remembers, or says it remembers nothing yet. It takes no input. Read-only.

### `write_memory`

Keeps what the critter remembers, replacing everything it remembered before. If it remembers
something this agent hasn't read, such as what its person just told it, nothing is kept, and the
reply says what that is, so the agent can write it again with both.

| Input  | Type   | What it is                                             |
| ------ | ------ | ------------------------------------------------------ |
| `text` | string | All it remembers, up to 20,000 characters, in Markdown |

## Whiteboards

A whiteboard holds up to 50 diagrams, each a title and its [Mermaid](https://mermaid.js.org/)
source.

### `read_whiteboard`

Reads every diagram on a whiteboard: its id, title, Mermaid source, and who drew it. Read-only.

| Input          | Type           | What it is          |
| -------------- | -------------- | ------------------- |
| `furniture_id` | string, if any | The whiteboard's id |

### `draw_diagram`

Draws a diagram, or redraws one whole by its id. The source must start with a kind of diagram
Mermaid knows, such as `flowchart LR`, `sequenceDiagram`, `classDiagram`, `stateDiagram-v2`,
`erDiagram`, `gantt` or `mindmap` (front matter and `%%` comments before it are fine). The browser
draws the rest; if Mermaid can't, the whiteboard's card shows the source instead.

| Input          | Type           | What it is                                          |
| -------------- | -------------- | --------------------------------------------------- |
| `diagram_id`   | string, if any | The diagram to redraw; left out, a new one is drawn |
| `furniture_id` | string, if any | The whiteboard's id                                 |
| `title`        | string         | What it shows, in a line                            |
| `mermaid`      | string         | The diagram's Mermaid source                        |

### `erase_diagram`

Erases a diagram for good.

| Input        | Type   | What it is                               |
| ------------ | ------ | ---------------------------------------- |
| `diagram_id` | string | The diagram's id, from `read_whiteboard` |

## Asking another critter

Each critter knows its own field: who you've said it is, what it remembers, and what it finished
lately. An agent that needs some of that asks, rather than guess. Its critter walks over to the
other's desk, puts the question, waits there for the answer, and walks back with it.

The critter asked finishes any tool it has in hand, comes to its desk and turns to its visitor. Its
own agent answers, in a conversation of its own, while any work it has under way carries on. It has
no tools and no files as it answers, and whatever it asks to do is refused, so an answer only ever
holds what the crib could read already. To have something looked up, give the critter a task with
`queue_task`.

Everyone in the crib can read what's asked and answered: it shows over the two critters' heads, and
in full on both their cards. Each answer is one more agent's turn, on the computer that runs the
critter asked.

### `ask_critter`

Asks a critter something and gives back what it says. It has 3 minutes to answer. One agent asks at
most 10 questions. A critter whose computer is off is asleep and one without an agent can't answer,
and either way the agent hears so without the walk. `punktown mcp` doesn't offer this tool, since it
has no critter to walk over.

| Input        | Type   | What it is                                                 |
| ------------ | ------ | ---------------------------------------------------------- |
| `critter_id` | string | Which critter, from `list_critters`                        |
| `question`   | string | What to ask, with all the critter needs, in 500 characters |

## Sharing work out

An agent can see who else is in the household and give one of them a task. The task joins the back
of that critter's queue, like any task a person queues, and the critter's own runner takes it up in
turn, in its own checkout. The agent only suggests the work: the queue, the leases and the rules
still decide what runs, and anyone in the crib can take the task back before it starts. The
critter's card shows who asked for it ("Pip asked"), and the agent taking it up is told which
critter's agent queued it.

One agent queues at most 10 tasks, and stops adding to a queue that already has 20 waiting, so an
agent that gets carried away, or two that keep handing work back and forth, can't bury the
household in it.

### `list_critters`

Lists the household's critters: each one's id, name (usually its checkout's folder), what it's
there for (`about`, the start of [its description](./the-meadow.md#who-a-critter-is), if the person
who runs it wrote one), whether it takes tasks, whose computer runs it now, its status, what it's
working on and what waits in its queue. `works_for` and `manages` list its managers and its team,
each with the job. `you` marks the agent's own critter. Read-only.

### `queue_task`

Gives a critter a task, at the back of its queue. Its agent starts with no memory of the
conversation, so the title says everything needed in one line; longer instructions go in a note
(`write_note`), which the title names. It gives back the new task's `task_id`.

To split a job into steps, queue the first and name its `task_id` in the next one's `after`. The
next step waits until that work is done, whichever critter does it, while its critter gets on
with the rest of its queue.

A task that suits a cheaper, faster or stronger agent than the critter's own can name one in
`agent`. An agent PunkTown doesn't know is refused. A question to look into rather than a change,
such as why the build is slow, is a `scout` task: its agent changes nothing, and files what it
found as a note. Work someone wants to look over before it lands can ask for a `pull_request`: it's
done on a branch of its own, pushed, and opened as a pull request once it's done. A `scout` task
can't, since it changes nothing.

| Input          | Type     | What it is                                                                |
| -------------- | -------- | ------------------------------------------------------------------------- |
| `critter_id`   | string   | Which critter, from `list_critters`                                       |
| `title`        | string   | The task, as its agent will read it, in up to 200 letters                 |
| `after`        | string[] | Optional: up to 5 tasks it waits for, by the `task_id` queue_task gave    |
| `agent`        | string   | Optional: the agent that does it: `claude`, `codex`, `gemini`, `qwen`     |
| `scout`        | boolean  | Optional: `true` for a question to look into, changing nothing            |
| `pull_request` | boolean  | Optional: `true` to have the work opened as a pull request once it's done |

## Managing other critters

A critter can have a team, and a manager, or several. [Who works for whom](./the-meadow.md#who-works-for-whom)
is drawn as an org chart in the meadow, where a person can suggest a job; an agent offers one
itself.

With a team, an agent can share its own task out. It does the work itself unless it's too big or too
vague for one agent, and then gives each critter a part with [`delegate`](#delegate). It ends its
turn rather than wait, and is woken in the same conversation once every part is in, with what each
agent said it did. See [Giving a manager something big](./the-meadow.md#giving-a-manager-something-big).

A job only stands once both critters agree. The agent offering has agreed already. The other
critter's own agent decides, in a turn of its own with no tools and no files, from who it is, who's
asking, what the job is and which jobs it has, and gives its reason.

A critter with no agent can't be offered a job, and neither can one the agent's critter works for,
however far up, or one with the job already. One critter manages at most 12 others.

### `offer_job`

Walks over to a critter, offers it a job working for the agent's own critter, and gives back what it
said. It has 2 minutes to decide. A critter whose computer is off is asleep: the offer stands, and
it decides once it's awake.

| Input        | Type   | What it is                                                                  |
| ------------ | ------ | --------------------------------------------------------------------------- |
| `critter_id` | string | Which critter, from `list_critters`                                         |
| `job`        | string | What it would do for the agent's critter, in a line or two (300 characters) |

### `end_job`

Ends a job between the agent's critter and another, whichever of them is the manager. Work already
handed over carries on.

| Input        | Type   | What it is                              |
| ------------ | ------ | --------------------------------------- |
| `critter_id` | string | The other critter, from `list_critters` |

### `delegate`

Gives a critter that works for the agent's own a part of the task in hand, walking over to do it.
The critter's agent takes it up in turn, knowing nothing of the task but what's written here, and
its report comes back to the manager's agent rather than to people. It gives back the part's
`task_id`. A part of a task that only looks into something only looks too.

One task is split into at most 20 parts, counting those sent back, and work is handed down at most
4 times from what a person asked for.

| Input          | Type     | What it is                                                                       |
| -------------- | -------- | -------------------------------------------------------------------------------- |
| `critter_id`   | string   | Which critter that works for the agent's own, from `list_critters`               |
| `title`        | string   | The part, in a line (200 characters)                                             |
| `instructions` | string   | Everything its agent needs, and how both will know it's done (4,000 characters)  |
| `after`        | string[] | Optional: up to 5 tasks it waits for, such as other parts, by `task_id`          |
| `agent`        | string   | Optional: the agent that does it: `claude`, `codex`, `gemini`, `qwen`            |
| `scout`        | boolean  | Optional: `true` for a question to look into, changing nothing                   |
| `pull_request` | boolean  | Optional: `true` to have the part's work opened as a pull request once it's done |

### `tell_part`

Tells the agent at work on a part something it needs to know now. It hears it as it works, and
carries on.

| Input     | Type   | What it is                        |
| --------- | ------ | --------------------------------- |
| `task_id` | string | The part, by what `delegate` gave |
| `message` | string | What to tell it (400 characters)  |

### `stop_part`

Stops a part that isn't needed any more, or takes it back if its critter hasn't started on it.

| Input     | Type   | What it is                        |
| --------- | ------ | --------------------------------- |
| `task_id` | string | The part, by what `delegate` gave |

### `send_back`

Sends a part that has come in back to the same critter to put right, ahead of the rest of its queue.
Its agent carries on from what it did. It gives back a new `task_id`.

| Input          | Type   | What it is                                                         |
| -------------- | ------ | ------------------------------------------------------------------ |
| `task_id`      | string | The part, by what `delegate` or `send_back` gave                   |
| `title`        | string | What's left to do, in a line (200 characters)                      |
| `instructions` | string | Optional: anything more its agent needs to know (4,000 characters) |
