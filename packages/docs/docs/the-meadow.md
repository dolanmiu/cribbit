---
sidebar_position: 3
title: The meadow
---

# The meadow

The meadow is PunkTown's web app, at [punktown.web.app](https://punktown.web.app): your crib
seen from above, with its critters and the village they live in. This page is a tour of
what you can see and do there.

## Signing in

Press **Continue with Google**. Google is the only way to sign in for now. The first time, PunkTown
makes your crib, **Mossbell Meadow**, with nothing to fill in. You come back to the same crib every
time, on any computer.

Your crib starts with a sample household of three critters: **Pip** the frog, who's working;
**Clover** the rabbit, who needs you; and **Bramble** the bear, who's done. They show how the meadow
looks while agents work, though no agent drives them. Clover is waiting for you to look over its
work: answer it from its card, as you would a real agent, and it hands the work in (or doesn't, if
you say no). Bramble has finished its test sweep and, once it's had a snack, brings it to you to
look over (see [Looking work over](#looking-work-over)). Each turns up your first
[treasure](#treasures) of its kind. Real critters move in when you run
[`punktown`](./cli.md) in a checkout.

## Getting around

The meadow is a little world you turn about like a model:

- **Turn** and tilt it by dragging, or with **Q** and **E**. In Build, where dragging builds,
  and in Buy with a piece in hand, drag with the middle button instead.
- **Slide** it by dragging with the right button, or with **WASD** or the arrow keys once you've
  clicked in it.
- **Zoom** by scrolling, or with **+** and **-**, from one critter to the whole island.
- **Recentre** with the round button beside **Options**.

On a touchscreen, drag with one finger to turn, with two to slide, and pinch to zoom.

The tray doesn't repeat these: they're on the **Controls** page in [Options](#options), with every
other key.

## The tray

The tray along the bottom holds everything else:

- **The roster**: a portrait of each critter. Its dot says how it is: green while it works, a
  breathing red while it needs you, and blue once it's done. A thought bubble shows a need
  running low. Whoever heads a team comes first and wears a crown, with a rule between them and
  everyone else; point at one to see how many critters work under it. Click a portrait to choose
  that critter.
- **The chosen critter**: its name, its status and what it's working on.
- **Pause** and **Play**, under the crib's name. Pausing holds every critter's needs, and the
  breaks they take for them, still for everyone in the crib; agents carry on with their tasks.
  There's no faster speed, since nothing makes an agent work faster. Life also stops a couple of
  minutes after the last of you leaves (see
  [Running a crib](./running-a-crib.md#the-clock-stops-when-everyone-leaves)).
- **Acorns**, beside pause and play: what the crib has to spend on furniture, groceries and pet
  supplies. When the count goes up, how much floats up beside it. See [Acorns](#acorns).
- **Who works for whom**, the button with a box over two more, which opens the household's
  [org chart](#who-works-for-whom).
- **Groceries**, the basket button, which opens the crib's online grocery shop. See
  [Groceries](./furniture.md#groceries).
- **Pet shop**, the paw button, which opens the crib's pet shop, for cats and dogs to adopt, their
  food and toys, and plants to grow in the aquariums. See
  [The pet shop](./furniture.md#the-pet-shop).
- **Options**, and the **mode switch**: **Live**, **Build** and **Buy**.

## Day and night

The meadow's light follows the real time of day where the crib's owner is: a peach dawn, a clear
teal day, a rosy dusk and a moonlit blue night, easing from one to the next. Everyone in the crib sees
the owner's day, so a friend on the other side of the world visits your crib by moonlight while
they have their lunch. The owner's meadow keeps the crib's time zone up to date whenever they open
it, after travelling too. The sun comes up around six and goes down around eight all year, since
the meadow knows the owner's time zone but not where in it they live.

There's no clock or day count to read, and nothing to set: the time is the owner's own.

## Live mode

Live is for watching and looking closer. Click a critter, a piece of furniture, a flower or a pet
to open its card. **Escape** closes a card.

Clicking a critter, or its portrait, also brings the view a little nearer to it, from wherever it
can be seen past the houses. The view doesn't follow it: turn, slide and zoom as you like, and
**Recentre** takes you back.

### A critter's card

The chosen critter's card says who it is, then has three tabs.

**Needs** shows its six needs as bars, with how it feels overall: _Feeling great_, _Content_, _A
little frazzled_ or _Worn out_. When a need falls below about a fifth, the critter goes off to see
to it, between tasks if it has an agent, and keeps at it until it's topped up.

| Need    | Seeing to it                                | Running low     |
| ------- | ------------------------------------------- | --------------- |
| Hunger  | Having a snack, or a meal                   | Getting peckish |
| Energy  | Taking a nap                                | Getting sleepy  |
| Fun     | Chasing butterflies                         | Getting bored   |
| Social  | Chatting with a neighbour                   | Getting lonely  |
| Hygiene | Splashing in the sea, or a shower or a bath | Feeling grubby  |
| Comfort | Resting somewhere cosy                      | Getting fidgety |

**Tasks** shows where the critter runs (on your computer, in someone's terminal, on PunkTown's
servers, or waiting for one), the last task it finished, and what's queued. Type a task in **Give
Pip a task…** and press **Queue**, and it goes to the back of the critter's queue. **Take back**
removes a task that's still waiting. A task is up to 200 characters, and it's the agent's whole
prompt, so say it the way you'd ask a colleague.

Under the line, **Agent** says which agent does the task. It starts as **Pip's own**, the agent its
checkout uses. Some work suits a cheaper or faster agent, such as Qwen Code for a quick rename, and
some a stronger one, so choose another for this task and its row says **With Qwen Code**. The
choice stays for the next task you give Pip until you change it back, and work sent back or tried
again asks for the same agent. The computer running Pip starts that agent for the task, so it needs
that agent's key too.

Some work is a question, not a change: "why is the build slow?", or "compare these two libraries".
Tick **Just look into it, changing nothing** before you queue it. Its agent reads and searches all
it needs but isn't allowed to edit a file or run a command, and it files what it found as a note in
a filing cabinet, where the household reads it. Its row says **Just looking, changing nothing**.
The tick goes once the task is queued, since the next task is usually a change.

Tick **Open a pull request when it's done** to have the work handed to you as a pull request,
rather than left in the checkout. It's done on a branch of its own, apart from the checkout, even
for the checkout's own critter. Once it's done, the computer running Pip pushes the branch and opens
a pull request with what Pip's agent said it did, using GitHub's command line, `gh`, signed in as
you. The pull request is the task's keepsake, so its flower links to it, and work sent back or
tried again goes on the same pull request. Its row says **Opens a pull request when it's done**,
and the tick stays for the next task until you clear it. The terminal and the desktop app both open
them.

A task an agent queued as one step of a bigger job may wait for other work first. It says
**Held up**, and what it's after, such as **After “Write the migration” (Fern)**, and the critter
gets on with the rest of its queue meanwhile. If that work didn't finish or was taken back, the
task says so, and stays held up until someone tries the work again or takes the task back.

While the critter is at work, you have three choices for what you type:

- **Queue** it, so it waits its turn behind the work in hand.
- **Tell now** sends it to the agent straight away, to change the course of the work in hand
  ("use the v2 API instead"). The agent stops the step it's on and carries on with your message in
  mind, keeping everything it has done so far. If it's waiting for an answer to a question, your
  message waits for the answer. One message waits at a time, until the agent has it. An agent that
  takes more than a few seconds to stop gets your message when its step ends, and the critter's
  work says so.
- **Stop** (the square beside the work in hand) ends the work. The task says **Stopping** until
  the agent has stopped, then **Stopped**. The work doesn't ask to be looked over: you already
  decided. Its changes may be half made, so check the checkout before you queue something new.
- **Undo** (the arrow beside the work the critter last finished) takes its changes back, on the
  computer that did it. The task says **Taking its changes back** until that computer has tried,
  then what came of it, such as **Put clock.ts back as it was before it.** It never loses anything
  done since: see [taking a task back](./cli.md#taking-a-task-back). The terminal and the desktop
  app both can, on the computer that did the work.

**Schedule** shows when the critter works without being asked, and what at, then what it does with
the rest of its time. See [When a critter works](#when-a-critter-works) and
[A critter's own time](#a-critters-own-time).

When a critter's agent wants to do something that needs your say-so, such as editing a file or
running a command, its card says **Pip needs you** and what the agent wants to do, with what would
actually run (such as the command, or the files it changes) beneath, above every tab: **Allow
once**, **Always allow** (for the rest of the task) or **Don't allow**. Only the answers the agent
offers are there. Anyone in the crib can answer, and the first answer to arrive, here or in the
terminal, is the one the agent gets.

When a critter has [asked another](./crib-tools.md#asking-another-critter) something, or been asked,
both their cards show the question and the whole answer for the next hour.

### Who a critter is

A critter that lives in a terminal or the desktop app has an agent, and its card starts with who it is.
Press **Describe** (or **Edit**) to say:

- **What it is and does**, in your own words, up to 8,000 characters. Its agent is given this as its
  system prompt with every task, so a change counts from the next one.
- **Where it works.** At **a writing desk** it has only the village's tools: your plugins, the
  boards, notes and the rest of the [crib's tools](./crib-tools.md). At **a computer** it also has the
  files and commands of the folder it lives in. Its desk shows which: a notebook and lamp, or a
  laptop.

**Clear** takes the description back, and the critter works at a computer as its agent comes.

Only the person whose computer runs the critter can write this, since it decides what an agent does
there. While nothing is running it, only whoever wrote it can change it. Everyone in the crib can
read it.

:::note

Claude Code leaves its own tools off at a writing desk. PunkTown has no way yet to tell other agents
to do that. It starts them in an empty folder, puts them in their read-only mode if they have one,
and refuses when they ask to change a file or run a command, but one that acts without asking could
still reach your files.

:::

### When a critter works

A critter with an agent can work to a weekly schedule. Open its **Schedule** and say when it should
work and what at, in your own words, up to 500 characters:

> Weekdays at 8, read my calendar and tell me what's on. Fridays at 5, go through the week's receipts.

Press **Set**. The critter's own agent turns that into shifts, and the card lists each with its times
and what the critter will do, so you can check it understood. To change the schedule, say so the same
way ("make the calendar one 9 instead"), or press the × beside a shift to remove it. If the agent can't
tell what you mean, the card says why.

At each time the shift's work goes to the back of the critter's queue. The critter finishes what it's
doing, and any break it's on, then goes to its desk and starts. When it's done it brings you the work to
look over, as with any task.

- **Times are yours.** They follow the clock where you were when you last set the schedule, through
  summer and winter time.
- **Nothing runs while its computer is off.** A shift it missed starts once the terminal or the
  desktop app is open again. It starts once, however many times it was missed.
- **Work never piles up.** If a shift's last piece of work isn't finished, or is waiting for your
  answer, the next one waits for it.
- **Each start uses your agent's tokens**, as any task does, and so does working out a change to the
  schedule. A critter keeps up to 12 shifts, each starting up to 24 times a day, at least 15 minutes
  apart.

The schedule is the same every week. For something to do once, give the critter a task.

Only the person whose computer runs the critter can set its schedule, and everyone in the crib can
read it, as with who it is.

### A critter's own time

A critter with an agent and no work to do decides for itself what to do next. After half a minute
with nothing to do, its agent is asked what it fancies, going by who it is, how it feels and what it
did last. It might watch the television, have a bath, make a meal, go for a swim, potter about, or walk
over to a neighbour with an idea. What it's thinking shows over its head as it sets off.

It then leaves it at least 10 minutes before it decides again, and work always comes first: anything
that comes in while it's deciding is taken up instead. If it has already gone off to do something, it
finishes that first, as with any break.

On its own time a critter can't work. Its agent has no tools, files or plugins to hand, only a list
of what there is to do in the meadow.

**Each choice uses your agent's tokens, and so does each line it says in a chat**, so a critter has
only so many calls a day. Open its **Schedule** and set **AI calls a day** under **Free will**:

- **20** is what it has until you say otherwise. **10**, **50** and **100** are the others.
- **Off** has it only see to its needs, and stay out of chats.
- Once it has used the day's, it goes on as if it were off until midnight, where its computer is.

The card says how many it has used today, and what it chose lately and why. Its agent is asked to
think only a little, where the agent has a setting for that, to keep each call small.

Only the person whose computer runs the critter can change this, as with its schedule. Working to a
schedule, doing tasks and answering a neighbour's question don't count towards the limit.

### What a critter remembers

Each task starts a new agent, which knows nothing the earlier ones learned. So a critter has a memory
of its own: its agent reads it as each task starts, and as one ends, keeps what a later task would
want to know, such as when the boiler is serviced, or what it tried and ruled out.

Open a critter's **Memory** to read it, just as its agent wrote it. Anyone in the crib can. The person
whose computer runs the critter can change it too:

- **Edit** puts right what it got wrong. Clear it all and press **Save** to have it start afresh.
- **Tell it something**, on a critter that remembers nothing yet, gives it a start.

If its agent writes its memory while you're editing, what you typed stays, and the card says saving
will replace what the agent wrote. If you change it during a task, the agent is shown your change
before it can write over it.

A critter also answers its neighbours' questions from what it remembers. Everyone in the crib can
read it, so don't have a critter remember a password.

### Who works for whom

A critter can manage others, and each of those can manage others again. The button with a box over
two more, in the tray, opens the household's org chart: every manager stands over its team, joined
to each by a line. It's a web rather than a tree, since a critter can work for several managers at
once. Whoever has neither a manager nor a team stands underneath, on their own.

A critter that manages others and works for nobody heads its team, so it's the one to talk to about
anything big. You don't need the chart to find it: heads come first in the tray's roster, each with
a crown.

Pick a critter in the chart to see, beside it, who it works for, who it manages and what each does,
in a line or two. To put two together, pick the one that would hand out the work, choose who could
work for it, say what the job is, and press **Offer the job**.

**Both have to agree.** Each critter's own agent makes up its mind, from who you've said it is and
who the other one is, and gives its reason. Until both have, the line between them is dashed. When
one says no, the job says why, and you can **Clear** it away or offer another. A critter whose
computer is off is asleep, and decides once it's on. An agent can offer another critter a job by
itself too, with [`offer_job`](./crib-tools.md#managing-other-critters).

Anyone in the crib can offer a job, and **End** one. There are a few things a chart can't hold:

- A critter with no agent can't agree to anything, so it can't manage or be managed.
- A critter can't manage anyone it works for, however far up, or the same work could go round in a
  circle for good.
- One critter manages at most 12 others.

A critter's card says who it manages and works for, in a line with **See**, which opens the chart.

### Giving a manager something big

Give a manager a task as you'd give any critter one. Its agent does the work itself when one agent
can do it well in one go. When it's too big for that, or too vague to start on, it works out what
you really want, splits it up, and gives each part to whoever's job it suits. A part goes in that
critter's own queue, and one that manages others can split it again.

- The task says **Shared out**, with its parts listed under it: who has each, and how it stands. A
  part says who it's **For**, and the manager's portrait says **Managing**.
- In the org chart, a line turns green while work is going down it, and the critter beside the
  chart says what it's on **Now**.
- The manager gets on with its other tasks, and its day, meanwhile. Once every part is in, its
  agent is woken with what each of them did. It checks the work, sends back what falls short, and
  finishes the job.
- You hear from the manager, not from everyone under it. Only the finished job comes to you to
  [look over](#looking-work-over). A part that opens a pull request comes to you as well, once the
  whole job is done, since only a person merges one.
- **Tell now** reaches the manager while it waits, and wakes it to take in what you said.
- **Stop** ends the whole job. Parts nobody has started are taken back, and those under way are
  stopped.

If a part's agent needs your say-so, its own critter asks you, as ever. A critter whose computer is
off is asleep, and the job waits for its part until it wakes. One job is split into at most 20 parts,
and work is handed down at most 4 times. Each part is another agent at work, so a job that's shared
out costs more than one that isn't.

### Looking work over

When an agent finishes a task, its critter brings the work to you, and its card says **Pip
finished**, above every tab: the task, what its agent said it did, in its own words, and any
keepsake it left, such as a pull request. Work done in a checkout by the terminal or the desktop app starts with what
git shows it did: the branch, the commits made and the files they change, and what was left
uncommitted. Under it, the card says what the work cost: how long it took, and the tokens and money
its agent says it used, such as **It took 12 min, 48k tokens, and $0.84.** The Tasks tab adds up
what all of the critter's work has cost so far, so an expensive critter stands out. Read it, then:

- **Looks good** lets the work stand. In a crib that merges accepted work (see
  [Options](#options)), the card says **“Looks good” merges its pull request too.** under a pull
  request's work, and the computer that opened the pull request merges it once you accept. The
  task says **Merging its pull request** until that computer has tried, then what came of it, such
  as **Merged its pull request: https://github.com/…/pull/7**. If GitHub refuses, say for checks
  still running or a conflict, the work stays accepted, and the task says why, in GitHub's words,
  so you can merge it there.
- **Send back** asks **What's left to do?** Say it, press **Send back**, and a follow-up goes first
  in Pip's queue. Its agent picks up the conversation the earlier task's agent had, where it can,
  and hears what you said is left. Where it can't, it starts afresh, so PunkTown tells it what the
  earlier task was, what its agent said it did, and what you said is left.

Work that stopped short says **Pip didn't finish**, with why: **Let it go**, or **Try again**, which
queues it again as it was asked unless you add something. Its agent picks up the earlier try's
conversation where it can, and is told the earlier try didn't finish, so it looks at what that try
left before it starts, along with any message you sent that the earlier agent never heard. Nothing is ever tried again unless someone chooses to. With more than one piece of work waiting,
the card shows the earliest first and says how many more there are. Anyone in the crib can look
work over, and the first verdict to arrive decides.

### A piece's card

Clicking furniture opens its card, which says what's in it:

- **Hooks**, such as what's on the calendar today: a calendar shows today's date and what's on, a letterbox
  how many letters wait, and a potted plant how it's growing. Each says who wired it
  up and how often it's looked up again, with **Ask** buttons to have a critter wire it up or look
  it up again. See [Furniture](./furniture.md#hooks).
- **What it keeps**: a kanban board's cards in their columns, a filing cabinet's notes, or a
  whiteboard's diagrams. See
  [Boards, notes and whiteboards](./boards-notes-and-whiteboards.md).
- **Food**: a fridge, freezer or pantry lists the groceries in it and says how full it is, with a button to order more.
- **A plugin's data**: a calendar, letterbox, filing cabinet, kanban board, whiteboard, bookshelf or
  workbench can show what one of your plugins holds, such as your week or a Trello board, or offers
  to. See [Views](./views.md).
- **Life**: a fish tank or terrarium shows its fish or creature going about its day, with how well
  it's fed or misted and how clean it is, and buttons to feed, mist or clean it. An aquarium also
  shows what's planted in it and what the crib has at home to plant. See
  [Keeping a tank](./furniture.md#keeping-a-tank).
- **What it is**: what critters use it for, whose plugins they use there, how many it seats and who's in it now, and
  what it's worth (you get it all back if you put it away), or for a treasure, what turned it up.

Only critters with an agent can be asked, which means those a terminal moved in for a checkout.

### A flower's card

Each task finished in the last week blooms as a flower in the raised bed beyond the work yard, up
to 24 of them. A flower's card says what the work was, who finished it and when, and links to any
**keepsake** its agent left: a page or pull request opens in a new tab, and a file's path can be
copied. A flower with a paper tag has one.

### A pet's card

A pet's card has its name and coat, what it's up to, its two needs (**Fed** and **Play**) as bars,
and what the crib has in for it, with a button to the pet shop. **Rename** gives it a new name for
everyone. See [Pets](./furniture.md#pets).

## What the critters are doing

You can read the meadow without opening anything:

- **Working**: a critter works at its desk, and ponders there while its agent thinks. When its agent
  uses a tool, it walks to the furniture that tool is used at, such as the calendar for Google
  Calendar, uses it, and walks back. The tool waits for the walk, so what you see is the work itself,
  as it happens. Its caption names the tool. If the tool doesn't work, the critter says why in a
  speech bubble. See [Crib tools](./crib-tools.md#tools-wait-for-the-walk).
- **Asking a neighbour**: a critter that needs to know something another looks after walks over to its
  desk and asks. Its question shows over its head, then the answer over the other's, and it goes back
  to work with it. See [Crib tools](./crib-tools.md#asking-another-critter).
- **Needs you**: it comes to the front of the village with a red dot over its head.
- **Gone quiet**: it's working, but its agent hasn't said anything for 10 minutes. It may be stuck,
  or just on a long build. Its card says when its agent last spoke, with **Stop the work** to end
  the work in hand, and its portrait and the browser extension say **Gone quiet** instead of what
  it was doing.
- **To look over**: it's done, and comes to the front of the village with a still blue dot over
  its head, behind anyone who needs you, bringing work for you to look over.
- **Done**: it wanders about, or goes off to do something it fancies, with what it's thinking
  over its head as it sets off. See [A critter's own time](#a-critters-own-time).
- **On a break**: it goes to the picnic table, the nap mats, the butterflies over the flower bed,
  the bench, the water's edge or the cushions, or to furniture you've placed for that need.
- **Cooking**: a hungry critter with a kitchen and groceries makes a meal, going from the fridge
  to the counter, the stove and the table, then the sink. Critters eating at the same table chat.
  See [Cooking](./furniture.md#cooking).
- **Washing**: a grubby critter with a bathroom showers or soaks in the bath, under a soft blur
  with suds and steam about it, then dries off at the towel rail and brushes its teeth at the
  basin. A grubby critter trails stink, and a clean one sparkles. See
  [Washing](./furniture.md#washing).
- **Playing**: a bored critter watches a cartoon on the television from the sofa, leans over the
  pool table with a cue, swims in the pool or the sea with ripples spreading round it, or stands
  nose to the glass of a fish tank or terrarium, following what's inside. See
  [Playing](./furniture.md#playing).
- **Sent somewhere**: click a piece in Live mode, pick a critter, and press what it should do
  there, such as **Watch** on the television or **Prepare food** on the fridge. It goes once it's
  free. See [Sending a critter](./furniture.md#sending-a-critter).
- **Chatting**: two critters on the bench, with each line over its speaker's head. Their agents
  are really talking, about the household's recent work or whatever's on their minds (see the
  [CLI](./cli.md#chats)).

The crib's cats and dogs go about among them on their own: pottering, napping, playing with their
toys, and eating from a bowl when they're hungry, or sitting by an empty one when there's no food
in. See [Pets](./furniture.md#pets).

The yard shows the queue too. Each waiting task is a card on the task board and a
sheet of paper on its critter's desk. A critter takes the card down as it starts the task, and hands
the finished work into the out-tray: cheerfully when it went well, and slumped when it didn't.

## Build mode

A new crib is open sea. You say where something goes, and the village works out what it looks like:
the shore, walls, doors, windows, roofs and everything holding them up. There's no plan to draw and
nothing to line up. The village is solarpunk: it runs on sun, wind and rain, and its gardens have
climbed onto the roofs.

1. **Click the sea** to raise land, or drag to raise more.
2. **Click the land** to build on it.
3. **Click a roof** to build higher, up to six storeys.
4. **Click a wall** to build out from it, on the same storey.

Drag to build a row. Before you click, a glassy block shows where the next one will go. Each block
lands with a pop, and land with a splash; **Sound** turns them off.

| Tool       | How it works                                                              |
| ---------- | ------------------------------------------------------------------------- |
| **Build**  | Click to add land or a block, or drag to add several                      |
| **Path**   | Drag to lay a path. Over the sea it's a pier, or a bridge between islands |
| **Paint**  | Click a block to repaint it, or drag across several                       |
| **Remove** | Click a block, a path or some land to take it away                        |

Whatever tool you hold, a click with the right button takes away, as does holding **Shift**. On a
touchscreen, pick **Remove**.

### Shapes

Pick a shape and one of ten colours. Each colour brings its own roof and doors.

| Shape      | What it makes                                                    |
| ---------- | ---------------------------------------------------------------- |
| **House**  | Brick walls under a pitched roof, tiled or grown over with grass |
| **Tower**  | A round tower under a pointed roof, a dome or a dome of glass    |
| **Castle** | Stone walls and battlements round a garden on top                |
| **Keep**   | A round stone tower, with battlements and a garden on top        |

Blocks of the same shape and colour that touch become one building, sharing one roof and one
inside. A different colour next door is a house of its own.

### What it works out for you

- **Over the sea or up in the air**: whatever has nothing under it gets something to stand on. A
  house past the shore stands on arches in the water, one built out from a wall gets posts or
  brackets, and a gap under a row of blocks becomes an archway to walk through.
- **Upstairs**: the top of a taller house is timber-framed and juts out over the storey below.
  Stairs go up by themselves inside, wherever there's room for them.
- **Roofs**: they follow the shape of the building. Some are turf, with plants spilling over the
  eaves. Solar panels go on slopes that face the sun, windows come up through the roof where there's
  room, and each roof may get a vent, or a chimney that sometimes smokes.
- **Up high**: one tall block by itself comes to a spire, and spires, towers and castles carry a
  wind wheel or a flag.
- **Castles**: a round block built high on a wall becomes a turret, a tower on a wider one gets a
  skirt of tiles, and castle walls over a path become a gatehouse with a portcullis. For a moat,
  leave the sea in.
- **At street level**: doors open onto paths, awnings and solar lamps turn up beside them, flags or
  lanterns hang across narrow streets, bushes and climbers grow against walls, copper butts catch the
  rain, and pots stand out on paving.

Buildings aren't only for show. Critters walk through the doors, round the walls and over the
bridges, and swim where there's no other way. They live on every floor, and take the stairs up to a
bed or a desk.

A house opens up when there's a critter inside, or when you rest the pointer on it, like a doll's
house: the side nearest you is cut away in a wave. You look at one floor at a time. The floors under
it stay shut, and the back walls stand with a ledge of every floor above. Which floor you see is:

1. the one the pointer rests on, so point higher or lower to go up or down;
2. otherwise the one with the critter or the piece you picked;
3. otherwise the highest with a critter on it.

### The household's own things

The desks, the task board, the out-tray, the picnic table, the trees and the rest find their own
places on whatever land there is, and move out of the way when you build where they stand. With no
land at all, the critters swim and the work still gets done. A little island has room for the desks
and the board first, and the rest turn up as it grows.

A crib from before there was sea to build on is land from edge to edge, with everything in it still
standing. Walls drawn by hand back then stay until you **Remove** them.

### Changing your mind

**Undo** and **Redo** take back your own building and do it again, as far back as 100 steps. The
village is shared, so undoing leaves alone whatever anyone else has built since. Land or a floor with
furniture on it can't be taken away until the furniture is moved.

## Buy mode

Buy is for furniture, in seven aisles: **Work**, **Home**, **Kitchen**, **Bathroom**, **Play**,
**Tanks** and **Garden**. Each piece shows what it costs in acorns. See [Furniture](./furniture.md) for every
piece, what it does and its price. An eighth aisle, **Treasures**, holds what the crib has found
(see [Treasures](#treasures)).

1. Pick a piece, and a preview follows the pointer: sage where it fits, terracotta where it
   doesn't. It has to go on land or a pier, can't cross a wall, and can't sit on something else. A piece
   the crib can't pay for yet shows faded on the shelf. You can still pick it up, but it won't go
   down, and the tray says how many more acorns it needs.
2. Press **Turn** or **R** to turn it a quarter.
3. Click to put it down. On a touch screen, tap where it should go.

Every house stands open in Buy. Once one of them has an upstairs, the arrows by the aisles go up and
down a floor, as do **Page Up** and **Page Down**. A piece upstairs has to stand clear of the stairs,
on a floor critters can get up to. Going up or down keeps the piece in hand, so that's how to move
one to another floor. The stairs find their own place, and move over for the furniture where they can.

Putting a piece down pays for it. To move a piece, click it with nothing in hand, then put it down
somewhere else; moving is free. **Put away**, or **Delete**, takes it out of the crib straight away,
with whatever it kept, such as a board's cards, and gives back everything it cost. **Escape** puts
a moved piece back where it was, and **Put back** returns a new one to the shelf.

### Acorns

Acorns are how a crib pays for furniture and groceries, and finished work is how it earns them:

- A new crib starts with **120**, enough for a few first pieces.
- Each task a critter's agent finishes earns **10**, whoever's computer it ran on. A task that
  fails earns nothing. Answering a sample critter's question counts as finishing its task.
- Putting a piece down costs its price. Putting it away gives the whole price back.
- Groceries cost an acorn to four each, paid as they're delivered. Food isn't sold back.

Everyone in the crib shares its acorns, as they share everything else. If two people buy at once
and there's only enough for one, the second piece doesn't go down, and the crib keeps its acorns.

### Treasures

As the household works, the crib finds treasures: garden ornaments that turn up when it has done
enough tasks, or looked enough work over. The first of each come quickly, a watering can with the
first task done and a spyglass with the first work looked over; the rest take longer. When one
turns up with the meadow open, the tray says who found what, such as "Clover found a watering can!"

Found treasures wait in the **Treasures** aisle, and go down free, one of each, like any other
piece. One not found yet shows how far the crib has got. See
[Treasures](./furniture.md#treasures) for each, and what turns it up.

## Sharing your crib

A crib is for a household: its owner and the people they ask in. Everyone in it sees the same
critters, village and furniture, and anyone can build, buy, give the critters work and answer what
they ask. Only the owner renames the crib, chooses where it runs, invites people and takes them
out.

### Inviting someone

1. Open **Options**, then **People**.
2. Press **Make an invite link**. The link appears under it, with the day it runs out.
3. Press **Copy link** and send it however you like.

Anyone signed in who opens the link can join, for a week, so one link can go to a few friends.
**Withdraw** closes a link early. Only the crib's owner sees its links.

### Joining one

Opening a link asks you to sign in with Google first, if you haven't. Then it says whose crib it
is: press **Join** to move in, or **Not now** to go to your own crib and leave the link for later.
If the link has run out or been withdrawn, it says so: ask for a new one. Once you're in, your
browser tab helps run the crib, as the owner's does (see
[Running a crib](./running-a-crib.md#sharing-out-the-critters)).

### Leaving, or taking someone out

On the **People** page, the owner can **Remove** anyone else, and anyone but the owner can
**Leave**. Both ask once more, since coming back takes a new invite. Someone taken out sees
**You're no longer in this crib** and goes on to their own. The owner can't leave their own crib.

Critters that live in a leaver's checkouts stay in the crib, waiting for their terminal, which can
no longer come back.

### More than one crib

You can be in several cribs: your own and any you've joined. The **Crib** page in **Options** lists
them under **Your cribs**. **Open** moves to another, and this browser opens it again next time.
Joining a crib before you've made one of your own means you don't have one yet: **Make a crib of
your own** makes it. Since every crib starts as Mossbell Meadow, the owner can give theirs a name
of its own on the **Crib** page.

## Options

**Options** opens a dialog with a page for each kind of setting:

- **Plugins**: remote MCP servers whose tools every critter can use, such as Google Calendar or
  Notion, and which piece of furniture each is used at. See the [CLI](./cli.md#plugins).
- **Crib**: its name, which only the owner changes, and where the crib runs. **On your
  computers**, everyone in the crib shares the work and time passes only while someone's there.
  **On PunkTown's servers**, life goes on while you're away; it needs a subscription, and only the
  crib's owner can choose it. **How long a task may run** stops a critter's work that runs past it,
  from 30 minutes to 8 hours, or **No limit**; only the owner sets it, and time an agent spends
  waiting on someone's answer doesn't count. Work that runs out of time fails, saying so, and asks
  to be looked over like any other. **Merge a task's pull request when its work is accepted**, off
  until the owner ticks it, has **Looks good** on a pull request's work merge it too, the
  repository's usual way, from the computer that opened it. Below that, **Running now** lists where
  each critter runs; in the
  desktop app, **Checkouts on this computer** lists the checkouts it runs critters for, each with
  its crew; and **Your
  cribs** lists every crib you're in. See [Running a crib](./running-a-crib.md).
- **People**: who's in the crib, and inviting, removing or leaving. See
  [Sharing your crib](#sharing-your-crib).
- **Account**: who you're signed in as, and **Sign out**. Tick **Tell me when a critter needs
  me, while PunkTown is in the background** to be told, on this computer, each time a critter starts
  waiting on someone, to answer it or to look its work over, while the meadow is in a tab behind
  others or a window behind another app. Your browser asks first. Click a notification to bring the
  meadow forward; it goes once the critter has its answer, wherever that came from. The desktop
  app's notifications can't be taken away, so there they stay until you clear them.
- **Controls**: how to get around the meadow, and the keys in each mode, as in [Keys](#keys) below.

**LLM Models**, **Appearance** and **Privacy** are there too, marked _Not ready yet_.

## Keys

| Key                 | Where | What it does                                |
| ------------------- | ----- | ------------------------------------------- |
| WASD or arrows      | Any   | Slides, once you've clicked in the meadow   |
| Q and E             | Any   | Turns the view                              |
| + and -             | Any   | Comes closer or draws back                  |
| Escape              | Any   | Closes a card, or drops what you're holding |
| Shift               | Build | Takes away instead, while it's held         |
| Ctrl+Z or ⌘Z        | Build | Undoes your latest building                 |
| Ctrl+Shift+Z or ⌘⇧Z | Build | Does it again; Ctrl+Y does too              |
| R                   | Buy   | Turns the piece in hand                     |
| Page Up, Page Down  | Buy   | Goes up or down a floor                     |
| Delete or Backspace | Buy   | Puts the piece in hand away                 |

## Accessibility and small screens

The needs are labelled meters, the roster and modes are labelled groups, and the line under
**Pause** and **Play** announces what's happening. With reduced motion turned on in your system's settings, critters
and pets stop walking about, the sea lies still and the camera goes straight where you send it. Choosing critters works from the keyboard through the
roster; building, placing furniture and opening cards still need a pointer.

On narrower screens the tray folds into three compact rows, and on a phone cards take the full
width. The meadow works down to 320 pixels wide.

## The desktop app and the extension

- **The desktop app** is a window around the same web app. Google turns sign-in away inside an
  app's own web view, so **Continue with Google** opens your browser instead, as the terminal does.
  Press **Continue with Google** there, and the app signs in and comes back to the front. Closed the
  tab too soon? **Open your browser again** brings back the same page. Links that leave PunkTown,
  such as a keepsake's, open in your browser too, and invite links point at the web app, so the
  people you send them to can open them. It also runs critters' agents, as the terminal does: on the
  Options dialog's Crib page, **Add a checkout…** moves in a critter for a checkout on your
  computer, and the agent chosen there (Claude, Codex, Gemini or Qwen Code) works through the tasks
  you give it, asking on its card in the meadow before it acts. **Stop** hands the critter back to
  its terminal (see [The desktop app](./running-a-crib.md#the-desktop-app)). There's no download
  yet: run it from the repository (see [Developing](./developing.md#run-a-surface)).
- **The Chrome extension** puts your crib in the browser's toolbar. Its popup lists each critter
  with its portrait, what it's doing and its task, as the meadow's caption does. A question shows
  straight away under the critter asking, with the same answers as its card, and so does finished
  work to look over, and pressing a critter opens a line to give it a task. Its button counts the
  critters waiting on someone, to answer them or to look their work over, and checks again every
  minute, with the popup closed too. Each new thing a critter starts waiting on also comes as a
  notification, such as **Clover needs you: Run npm test**, which goes once it's answered,
  wherever that was; click it to open the popup there. A question from a critter with an agent
  can be answered from the notification itself, with **Allow once** or **Don't allow**, as the
  agent offers them; **Always allow** is left to the popup and the meadow, as a bigger yes than a
  notification should give. What already waited when you chose the crib
  isn't news, so only the count says it. In several cribs? Pick another from the crib's name at
  the top; the count and the notifications follow the crib you chose. To sign in, press **Continue with
  Google**: the web app's connect page opens in a tab, and **Continue with Google** there signs the
  extension in. There's no download yet: load a build of it (see
  [Developing](./developing.md#against-the-emulators)).
