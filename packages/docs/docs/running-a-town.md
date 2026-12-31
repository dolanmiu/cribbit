---
sidebar_position: 9
title: Running a town
---

# Running a town

A town is shared: everyone in it, on every computer they open it on, sees the same critters, the
same clock and the same walls. Something has to run those critters, which today means living through their needs, and soon
means running the agents behind them. PunkTown gives each town one of two homes for that work.

| Town       | Where the critters run                               | When time passes            |
| ---------- | ---------------------------------------------------- | --------------------------- |
| **Local**  | On the computers of everyone in the town, shared out | Only while someone is there |
| **Hosted** | On PunkTown's servers                                | Always, even with nobody in |

Every town starts local. Hosting costs money to run, so it needs a subscription. The town's owner
chooses on the Options dialog's Town page, which offers hosting only while their account carries
the `hosted` claim that billing will set, and the database rules check the claim again. Until
billing exists, the claim is handed out by hand (see [Trying it out](#trying-it-out)).

## Runners

Every copy of PunkTown open on a town is a **runner**: a browser tab, the terminal app, the desktop
app for each checkout it runs, or PunkTown's server for a [hosted town](#hosted-towns). A runner
writes itself into the town
(`cribs/{cribId}/runners/{runnerId}`) and beats every 20 seconds. It counts as alive for 90
seconds after its last beat. Nobody has to announce that a runner has gone: when a laptop sleeps,
a tab crashes or the network drops, the beats stop and the runner stops counting.

## Sharing out the critters

Each critter is run by exactly one runner, recorded as a **lease** at
`cribs/{cribId}/leases/{critterId}`. A lease is good for as long as its runner is alive, so there
is nothing to renew, and a runner that goes quiet loses all its leases at once.

Who runs which critter is a pure function of the town, `assignCritters`. Each home (see below) is
shared out on its own, between the runners offering that home:

1. Share the critters out between the live runners in proportion to the capacity each offered,
   the earliest arrival taking any odd one.
2. Leave a busy critter with the live runner already running it, even past that runner's share.
   A critter is busy while its agent is mid-task: it has a home, and it is `working` or `blocked`
   or has a task `active` or `blocked`. The agent works in that computer's checkout and can't
   follow the critter, so moving it would cut the task short. It counts against the runner's
   share, and the sharing-out balances again once the task ends.
3. Leave every other critter with the runner already running it, while that runner is within its
   share.
4. Give the rest to whichever runner has the most room left.

Every runner works this out from the same town and acts only on its own part: it claims critters
the sharing-out gives it and hands back the ones it gives to someone else. Nobody coordinates, and
a runner joining or leaving moves as few critters as it must. When a second player opens a town of
three critters, the first keeps two and hands one over; when they close their laptop, their critter
comes back within about a minute and a half.

The database rules are what make this safe. A claim must name one of the claimant's own live
runners, and nobody can take a lease from a runner that is still beating. Two runners that briefly
see the town differently can leave a critter waiting a moment, but never run it twice. Only a
critter's runner may change what it is doing (its status, needs and position), and its writes
check the lease in the same transaction, so a tab that lost its critters while asleep cannot wake
up and write stale state over the runner that took them on.

## People coming and going

Someone joins a town by writing their own membership with an invite's code, which the rules accept
only while the invite is open and belongs to that town (see
[Sharing your town](./the-meadow.md#sharing-your-town)). Their tab then offers itself as a runner
like anyone else's, and takes its share of the critters.

Leaving closes the meadow first, so the tab stops its runner while it's still allowed to, and only
then removes the membership: the client sends writes in the order they're made. Someone the owner
takes out can't do that, so their runners stop beating once the rules turn them away, and their
critters move to another computer within about a minute and a half, as when a laptop sleeps.
Critters that live in their checkouts have nowhere to go, and wait for a terminal or desktop app
that can't come back.

## Homes

An agent working in a checkout can only run on the computer that checkout is on. So a critter has
a **home**, and only a runner offering the same home may run it. The rules check this on every
claim.

- **No home** (`null`): any browser tab can run the critter. The sample household lives here.
- **A checkout**: running `punktown` in a checkout, or adding it to the desktop app, moves a critter
  in for it, and only a terminal in that checkout or the desktop app on that computer runs it. The
  home is a hash of the computer's id and the checkout's path, so it says nothing about either. It
  is also the critter's id, so running `punktown` there again finds the same critter. The desktop
  app reads the same computer id the terminal keeps, so the two find the same critter for a
  checkout, and whichever arrived first runs it.

A terminal offers its checkout's home and room for one critter, and the desktop app does the same
for each checkout it runs (see [The desktop app](#the-desktop-app)). Close them, and the critter
waits on the Town page for its terminal or desktop app to come back, rather than going to a browser
tab. A critter's home never changes once it moves in.

Critters and runners stored before homes existed count as having none. The rules read a missing
home as `null`, and a critter's next checkpoint writes `null` in so it matches its schema again.

## Signing the terminal in

A terminal can't show Google's sign-in, so it borrows the web app's:

1. The terminal listens on `127.0.0.1`, on a port the system picks, and opens
   `/connect?port=…&state=…` in the browser. `state` is a one-off code.
2. The person presses **Continue with Google**. The page signs in with Google again (as whoever is
   already signed in there), takes Google's ID token, and posts it back to the terminal as a form.
3. The terminal accepts only a post from the web app's origin that carries the code. It signs in to
   Firebase with the token and keeps the session in a file only its owner can read.

The page only ever posts to `127.0.0.1` and asks the person to press the button themselves, so a
link from elsewhere can't sign a terminal in quietly. It still trusts the program listening on that
port, the same as any command-line sign-in that goes through the browser, so the page asks the
person to go on only if they just ran `punktown`.

The desktop app signs in the same way, since Google turns sign-in away inside an app's own web
view. Its Rust side does the listening, and adds `app=desktop` to the page's address so the page
names the app rather than the terminal. It hands the token to the window, which signs in to
Firebase with it and keeps the session as the web app does. Asking again while it waits opens the
same page, rather than a second sign-in, and a sign-in nobody finishes ends after ten minutes.

The Chrome extension can't listen on a port, so the page messages it instead, through Chrome. Its
popup keeps the one-off code in the browser's session storage and opens
`/connect?app=extension&extension=…&state=…`. Chrome lets only the web app's own site message the
extension (its manifest's `externally_connectable`), and the extension's background takes a
message only from that origin and with the code, signs in to Firebase with the token, and spends
the code. Firebase keeps the session where the popup and the background both find it. The
background counts the waiting critters onto the toolbar button every minute, reading the town with
Firestore's lite build, since a service worker can't hold a live connection open.

## The clock stops when everyone leaves

The town's clock counts how long it has lived, a minute for every real second while it plays, and
needs count its minutes rather than real time, so the clock is the only thing that decides whether
life goes on. It isn't the time of day, which the meadow's light takes from the owner's own clock
(see [The meadow](./the-meadow.md#day-and-night)), and it only pauses or plays: there's no faster
speed, since nothing makes an agent work faster. The first runner to arrive stamps the clock's `keptAt` every 30 seconds, and the
clock stops two minutes after the last stamp. Nobody has to be there to stop it: when the last
player leaves, the stamps simply end. Every player works the time out the same way, capped at that
moment, so the meadow waits where it was left.

The next runner to arrive finds the clock stopped and starts it again from the minute it stopped
at. Coming back after a week replays only the minutes that were lived, never the week. A hosted
town uses the same clock, kept by PunkTown's servers, so its time never stops.

The town also stores its owner's time zone, as `timeZone`, which only the owner may change. The
owner's meadow writes it when they open the town in a different one, so the daylight every player
sees is the owner's. A town from before time zones has none until its owner's meadow or terminal
adds it, and until then each player sees their own day. Its other players' runners can't keep its
clock in the meantime, since the rules check the whole town against its schema on every change. A
clock left on the fast forward there once was reads as playing, and the next runner to keep it
starts it again at play.

## What each runner does

`runnerDuties` turns the town into a list of duties for one runner, and the app carries them out:

| Duty         | When                                                                       |
| ------------ | -------------------------------------------------------------------------- |
| `join`       | The runner is not in the town yet, or was cleared out of it.               |
| `heartbeat`  | Its last beat is 20 seconds old.                                           |
| `keepClock`  | It arrived first and the clock's stamp is 30 seconds old, or anyone if 60. |
| `claim`      | The sharing-out gives it a critter that is free or whose runner is gone.   |
| `release`    | The sharing-out gives one of its critters to someone else.                 |
| `checkpoint` | A critter it runs has needs stored six meadow hours behind the clock.      |
| `forget`     | It arrived first and another runner has been gone ten minutes.             |
| `ask`        | A critter it runs with no home is waiting on you, and has asked nothing.   |
| `settle`     | A critter it runs with no home has had its question answered.              |

Duties are data, so the sharing logic is tested without Firestore, and each duty is one small
write.

A runner works its duties out by the server's time, not its computer's. The stamps it compares,
such as each runner's last beat, are the server's, and so is the time the rules judge its writes
by. A computer whose clock ran a few minutes ahead would otherwise count every other runner gone,
and try claims the rules refuse, and count itself gone too, beating on every look and taking no
other part. Each of its own beats (`join` and `heartbeat`) is stamped with the server's time, so it
measures how far its clock is from the server's (`measureClockDrift`): the stamp less its own time
halfway through the write. Firestore shows a stamp still on its way as the computer's own time, so a
beat counts once its write lands, and one the rules refuse counts for nothing.

## Running tasks

A task belongs to a critter and waits in its queue, in `order`, until the critter's runner takes it
up. Only a terminal or the desktop app runs tasks, since only they have a checkout for an agent to
work in, and each runs one task at a time for each checkout. Anyone in the town may add a task or move one along; the critter's status
can only be changed by the runner holding it, through the same lease check as every other write
for a critter.

A task is queued from the terminal (`punktown "…"`) or from the meadow, where the selected critter's
card has a Tasks view: anyone in the town can give any critter work there, and it goes to the back
of that critter's queue. An agent can queue work too, through the
[town's tools](./town-tools.md#sharing-work-out): the task names the critter whose agent asked for
it in `queuedBy`, which the rules check is a critter of the town and never let change, and its card
says who asked. A task can be taken back while it still waits. That happens in a
transaction which deletes it only if it is still `queued`, so a task an agent has already started
stays, to say how it went.

A task may wait for others, named in `after` as it's queued (up to `mostWaitedFor`, five), such as
an agent splitting a job into steps for several critters. The rules keep `after` as it was queued.
The critter's runner passes over a task until each of those is done (`awaitedBy`, used by
`nextTask`), and takes up the rest of the queue meanwhile. A task waits for the latest try at each,
so work sent back or tried again counts once what came of it is done. Done counts as soon as the
work ends, before anyone looks it over. Work that didn't finish, or was taken back, holds the task
up, since a step shouldn't start on top of work that isn't there. The meadow says so, and someone
can try that work again or take the task back. Tasks stored before this lack `after`, which reads
as `[]`, and each write fills it in.

A task may ask for an agent by name, in `agent`, set as it's queued and kept by the rules, since
some work suits a cheaper or faster agent than its checkout's and some a stronger one. Its runner
starts that one for it from `knownAgents` (`agentFor`), and the checkout's own for a task that asks
for none, or for one this runner doesn't know, rather than hold the work up. Work sent back or tried
again asks for the same agent. Tasks stored before this lack `agent`, which reads as `null`, and
each write fills it in.

Every task's prompt ends by asking its agent to read what its critter remembers with `read_memory`
as it starts, and to keep what a later task would want to know with `write_memory` as it ends (see
[Town tools](./town-tools.md#memory)), so what one task's agent learns about the checkout reaches
the next, which starts a new agent knowing nothing. A critter's memory is a document of its own,
`cribs/{cribId}/memories/{critterId}`. It steers an agent on somebody's computer, so the rules let
only that person change it, as with its description, and an agent goes by it only if its own person
wrote it (`ownMemory`). A memory kept in a filing cabinet, as they all once were, is moved out by the
critter's runner the first time it holds the critter (`unfile`), if its own person wrote it.

A task may be a question to look into rather than a change (`scout`), set as it's queued and kept by
the rules. Its agent is told it can't change anything and to file what it found as a note with
`write_note`. Its runner refuses every step the agent asks to take that edits, deletes or moves a
file or runs a command (`keptFrom`), without asking anyone, and puts an agent that offers a mode
for changing nothing, such as Codex's `read-only`, in it (`lookingMode`). Some agents change files
without asking, which a refusal can't stop. A planning mode isn't used, since agents end one by
asking to start changing things. Work sent back or tried again still only looks. Tasks stored before
this lack `scout`, which reads as `false`, and each write fills it in.

A task may ask for its work to be delivered as a pull request (`pullRequest`), set as it's queued
and kept by the rules, and carried over to work sent back or tried again. Its runner does it on a
branch of its own, and once the agent has finished, asks the place it worked to deliver it
(`Workplace.deliver`, from `workIn`): the runner pushes the branch and opens a pull request with
`gh`, or finds the one an earlier try opened. The terminal and the desktop app both do the work in a
worktree of its own (`worktreesOf` from `@punktown/crib/agents`, `ownPlace` sending the checkout's
own critter's work there), from the remote's default branch. The report says what came of it, and
the pull request's address is left as the task's keepsake (`pullRequestKeepsake`), written by the
runner as the person running it. Work that failed is never delivered. A runner with nowhere apart to
work leaves the work where it was done and says so. Tasks stored before
this lack `pullRequest`, which reads as `false`, and each write fills it in.

Anyone in the town may ask for an agent's finished work to be taken back (`undo`, written by
`TaskWrites.askToUndo`): the rules let the ask be written on a finished task with a report, as the
signed-in person, stamped with the server's time, once its last ask has been answered. The runner
holding the critter answers it (`createUndoing`, `answerUndo`), once, keeping who asked and when.
It waits until the critter has no work in hand, and starts none until the undo is over, since
taking work back changes files where the critter works. How is up to the runner (`undo` in its
options): the terminal and the desktop app take it back from the checkpoints they kept around the
task (see [taking a task back](./cli.md#taking-a-task-back)), both with `undoIn` from
`@punktown/crib/agents`, and any other runner answers that only they can.
Tasks stored before this lack `undo`, which reads as `null`, and each write fills it in.

The town's owner can have accepted work's pull request merged too (`mergeOnAccept` on the town,
off by default, since merging lands code where everyone works). Accepting a pull request's work that
was done, in a town that merges, asks for the merge in the same write (`merge`, written by
`TaskWrites.review`, which reads the setting in its transaction), as the reviewer, stamped with the
server's time; the rules hold the ask to that write. Only the computer that opened the pull request
has `gh` signed in for it, so the runner holding the critter merges it and answers (`createMerging`,
`answerMerge`), once, keeping who asked and when. Merging changes nothing where the critter works,
so its work carries on meanwhile. The terminal and the desktop app both merge with `mergeIn` from
`@punktown/crib/agents`: it finds the pull request for the task's branch (`branchOf`), merges it the
repository's first way in GitHub's order with its branch left as it is (or into its merge queue,
which the answer says), and leaves one already merged or closed alone. A merge GitHub refuses, or
one the owner turned the setting off before, leaves the work accepted, and the answer says why; any
other runner answers that only they can.
Tasks stored before this lack `merge`, which reads as `null`, and towns lack `mergeOnAccept`, which
reads as `false`, until whoever next keeps the clock fills it in.

Anyone in the town can also steer work under way (`active` or `blocked`):

- **A message** for its agent goes in the task's `message`, with an id, who sent it and when. One
  waits at a time: the rules refuse a message while another waits. The runner hands it to the agent
  and clears it (`heard`), matching it by id, so it is handed over once.
  - Over ACP, the runner cancels the agent's turn (`session/cancel`) and sends the message as the
    next prompt in the same session, so the agent keeps what it has done and learned.
  - A message that comes while the agent waits on a permission question waits for the answer, so
    the question is never left hanging.
  - The cancel is sent only once the agent has started its turn (its first update), since agents
    can miss a cancel that comes before they have the prompt. An agent that hasn't ended its turn
    15 seconds after the cancel has the runner say the message is waiting on it.
- **A stop** goes in `stop`, with who asked and when, and stays there. The runner aborts the agent
  and ends the task `failed`, with a report that says it was stopped and what the agent had said so
  far. Stopped work doesn't wait to be looked over. If the agent finished just as the stop came,
  the finished work stands.

An agent that doesn't answer the handshake (`initialize`, then `session/new`) within 3 minutes
fails its task, so it can't hold its critter at work. The wait is long because `npx` may fetch the
agent first.

The town's owner can limit how long a task may run (`taskLimitMinutes` on the town, from half an
hour to a working day, or no limit, the default). An agent that loops, or waits on something it
can't show, would otherwise hold its critter all day. Its runner counts the agent's working time
from when it started the task, leaving out time spent waiting on someone's answer, since the meadow
already shows that critter needs someone. A task still running at the limit is stopped and ends
`failed`, with a report that says it ran out of time and what the agent had said so far. Unlike
work someone stopped, it waits to be looked over, since nobody has decided anything about it. A
limit changed while a task runs applies to that task too, counted from when it started. Towns made
before the limit existed have none, and whoever next keeps the clock fills that in.

An agent can also hang without running long: on a dialog it can't show, a network call, or a loop
that says nothing. Its runner notes when it last heard anything from the agent, every word and step
it sends over ACP. After 10 minutes of silence (`runnerSettings.quietAfterSeconds`), the runner
writes the critter's `quietSince`, the moment it last heard from the agent. The meadow then says the
critter has gone quiet, and the terminal or desktop app running it says so too. Nothing is stopped,
since a long build is quiet as well and only a person can tell the two apart. When the agent speaks
again, or the critter's status changes, the runner clears it. As with the time limit, time spent
waiting on someone's answer doesn't count. Only the runner holding the critter writes
`quietSince`, which the rules check as they do its `activity`.

| What happens                  | Task      | Critter    |
| ----------------------------- | --------- | ---------- |
| The agent starts on it        | `active`  | `working`  |
| The agent asks to act         | `blocked` | `blocked`  |
| Someone answers               | `active`  | `working`  |
| The agent finishes            | `done`    | `complete` |
| The agent fails or is stopped | `failed`  | `complete` |

A task's end keeps what its agent said it did, for whoever looks the work over (see
[Looking finished work over](#looking-finished-work-over)).

Each status change stores the critter's needs as they stand, as a checkpoint does, since a
critter's status changes how its needs move. The terminal makes a critter's writes one after
another, so the last one made is the one that stands. A task some earlier run left `active` or
`blocked` is marked `failed` rather than run again over its half-made changes.

The meadow shows each status where you can see it. A working critter walks to its desk, one whose
agent is asking to act comes to the front of the village with a red dot over its head, and a
finished one wanders about. Where a critter goes follows from its status and the real clock, so
every player's meadow agrees and nothing is written as it walks.

The queue shows in the yard too. Each waiting task is a card on the task board
and a sheet of paper on its critter's desk, and finished work piles up in the out-tray. When a
critter's task ends it walks over and hands it in, and when it starts the next it takes the card
down from the board on its way back to its desk.

### Breaks between tasks

A critter goes off to see to a need that has run low, as a life-sim resident does, but a critter
whose agent does real work only goes between tasks, never in the middle of one. When a task ends and
a need is low, the status change starts the break at once (`statusChange`), and the terminal holds
the critter's next task until the need is topped up (`onBreak`) and says so. Breaks are short: an
hour of the town's clock passes in a real minute, so even a nap is over in a couple of minutes. A paused
clock holds nothing up, since needs don't move while it's paused, and taking up work again cuts any
break short. A critter with no agent, such as the sample household, takes a break whenever it likes.

In the meadow, a critter on a break goes to the place for its need: the picnic table for a snack,
the nap mats, the butterflies over the flower bed, the bench for a chat, the water's edge for a
splash, or the cushions somewhere cosy.

### Chats

A chat on the bench is two agents talking. When a critter run by a terminal or the desktop app goes
off for a chat, its runner asks another critter whose agent is running, done with its work, in
no other chat and with calls left for the day (`chatPartners`), the one it chatted with longest ago
first. A critter can also [choose to chat](#a-critters-own-time) in its own time, and says its first
line as it starts. Both runners do this with the same `startChatter` in `@punktown/crib/agents`. The pair keep one document in the
town's `chats` collection, started over for each chat. The critters take turns, the one who started
first: whenever it's its critter's turn, each runner asks its own agent for the next line
(`chatPrompt`), telling it what the two have finished lately so they talk about the household's real
work, and adds the line. A critter with nothing else to do meets the other at the bench, and every
player sees the latest line over its speaker's head, with a thought over whoever is thinking of the
next.

Each line is an agent's turn, which costs tokens, so `chatSettings` keeps chats small: six lines at
most, each a sentence or two, and a critter's breaks start one at most every half an hour. Each line
is one of the calls a critter may make in a day, and a critter with none left ends any chat it's drawn
into. A chat nobody
has added to for three minutes, because the other terminal closed, say, is over without anyone
saying so. An agent in a chat works in an empty folder (`chat` beside the terminal's files, which
the desktop app makes there too), with none of the town's tools, and its runner refuses anything it
asks to do. A terminal started with `--no-chats`, or the desktop app with **Chat on the bench on
their breaks** unticked, ends any chat its critter is drawn into without asking its agent. The rules
hold each line to its length, and check that a pair's chat lives under the id their two critters make.

### A critter's own time

A critter run by an agent decides what to do when it has nothing to. The runner holding it watches for
that (`isAtLeisure`): no task it could take up, no break it's on, nowhere it's been sent, no chat, and
the clock not paused. After `idleForSeconds` (30) of it, and at least `decideEveryMinutes` (10) after
it last chose, `startDeciding` asks its agent:

1. `freeChoices` lists what it could do: each thing the household's furniture is for, a place in the
   meadow for a need nothing is built for, a chat with each of up to four neighbours who could
   answer, or pottering about. Work is never on the list.
2. The agent gets the list, numbered, with how the critter feels, what it finished and what it chose
   last (`whimPrompt`), in an empty folder with no tools, and has `decideWithinSeconds` (90). It's set
   to think as little as it usefully can (`littleThought`), where it offers the Agent Client
   Protocol's setting for that, for that session alone.
3. Its reply is a number, a thought and, for a chat, its opening line, as JSON. Anything it wasn't
   offered is dropped (`whimFrom`).
4. The critter does it as a player would have it do it: an order to a piece (`sendCritter`), a need
   it goes off to see to, or a chat begun.

If work comes in while the agent is thinking, the decision is stopped and nothing is done.

What it chose, and how many calls it has made today, live in `cribs/{cribId}/freeWills/{critterId}`
beside the limit its person set. A call is counted there, in a transaction, before the agent is asked,
so neither starting the terminal again nor a crash gives any back. The day ends at midnight on the
computer running it. The rules hold the document to the same people as who the critter is, and a
runner goes by only its own person's. A critter whose limit is 0 or spent only sees to its needs,
as one with no agent does.

The agent is any program that speaks the
[Agent Client Protocol](https://agentclientprotocol.com). The terminal starts a fresh one in the
checkout for each task, gives it the task's title as its prompt, and shows each step it takes. It
asks the person before every step the agent wants permission for. See the [CLI](./cli.md#agents)
for which agents it can run. The desktop app runs tasks the same way, with the same code
(`createTaskRunner` and `runAcpTask` in `@punktown/crib/agents`), and asks in the meadow.

### The desktop app

The desktop app runs the critters of checkouts on its computer, as a terminal in each would. On the
Town page, under **Checkouts on this computer**, **Add a checkout…** asks for a folder; choosing
one inside a checkout finds its top, as running `punktown` there would. The checkout's critter moves
in, and the app becomes its runner: a `desktop` runner offering the checkout's home and room for its
crew, beside the window's own runner for the critters with no home. Each checkout is a runner of
its own, so several run at once and each takes its own critters.

Each checkout houses one critter until its row's **−** and **+** set a crew, up to eight, as
`punktown --crew` does in a terminal (`crewOf`). The crew is remembered with the checkout, and
changing it starts the crew again, so it waits while any of them has work in hand. Each crewmate
moves in and works as the terminal's do, with the same `startCrewmate` from `@punktown/crib/agents`:
the checkout's own critter in the checkout, and the rest in a git worktree of each task's own
(`worktreesOf`), in the folder beside the terminal's files where the terminal keeps its crew's.

Its agent is the one chosen above the list, for every checkout on this computer: Claude, Codex,
Gemini or Qwen Code, each started with `npx` as the terminal starts them. It changes only between
tasks, since a task under way keeps its agent. A web view can't start a program, so the app's Rust
side starts the agent in the checkout and passes its messages to the window and back; the window
runs the task over ACP as the terminal does. An app opened from the Dock starts with almost none of
the person's environment, so the agent is started with their login shell's instead, which has the
`PATH` that finds `npx` and the API keys set in their profile. With no terminal to answer in, the
agent asks in the meadow, on its critter's card.

**Agents at once** caps how many agents work together on this computer, across every checkout the
app runs and every terminal there. It's the same limit as `punktown agents limit` (see
[the CLI](./cli.md#how-many-agents-work-at-once)), kept in the terminal's `agents.json`. Each task
takes a turn from the terminal's `agent-turns` folder before its agent starts, through the app's
Rust side, and gives it back as it ends. Past the limit, a task stays queued, and its critter says
it's waiting its turn, until another agent's task ends.

The checkouts' folders are remembered on that computer, for each town and each person, and never
written to the town: only their critters' homes are. **Stop** stops running a checkout here, and
its critter waits for its terminal or the desktop app, like any critter whose computer has gone.
Closing the app stops every agent it started, along with anything they started. So does an app that
crashes or is force quit, which runs none of its own code: the first agent starts a keeper, the
app's own program run with `--keep-agents`, told of each agent's process group as it starts and
ends. Once the app has gone, however it went, the keeper asks every group still running to finish,
and ends what's left a few seconds later, as the terminal's keeper does.

Each task's report starts with what git shows it did, as the terminal's does (see
[the CLI](./cli.md#give-it-a-task)): the commits it made and the files it left uncommitted. Both
measure it with the same `checkoutPlaceOf` from `@punktown/crib/agents`, given git; the app runs git
through its Rust side (`run_git`), in the person's login environment, without the variables that
point git at one repository. It keeps no checkpoints around a task yet, so it can't take one back.

Work asking for a pull request is done in a worktree of its own, as the terminal does it, in the
same folder beside the terminal's files, so either can carry on a task the other left there. Both
keep worktrees with the same `worktreesOf`, which reaches the computer only through a `Machine`: git,
`gh`, files, and the setup commands of `.punktown/worktrees.json`. The app's Rust side does each of
them (`run_git`, `run_gh`, `path_exists`, `read_text`, `copy_path`, `same_file`), and runs setup
commands as it runs agents, each leading a process group of its own.

The desktop app's agents get the town's own tools, as the terminal's do (see
[Town tools](./town-tools.md)), and decide what to do with their own time, chat on the bench and look hooks up again as the terminal's do
(see [Chats](#chats) and [Hooks](#hooks)). They get the town's plugins too (see
[the CLI](./cli.md#plugins)), signed in to as the terminal's are: the app reads and refreshes the
same `plugin-logins.json` (`read_plugin_logins`, `write_plugin_logins`), so a plugin signed in to
with `punktown plugins sign-in` works in the app as well, and one that needs signing in is left out
and said so once. The app's Plugins page signs in to one, or out of it, as
`punktown plugins sign-in` does: the Rust side listens on `127.0.0.1` for the browser to come back
(`listen_for_plugin_sign_in`), the plugin's sign-in page opens in the person's browser, and the
window trades what comes back for tokens with the shared `signInThrough`
(`@punktown/crib/plugins`). A plugin's servers send no CORS a web view would need, so the window
reaches them with `tauri-plugin-http`'s `fetch`, through the app's Rust side.

Under **Beyond their tasks**, the Town page's checkouts can be kept out of chats and refreshes, as
the terminal's `--no-chats` and `--no-refresh` do, since each is an agent's turn that costs tokens.
The choice is this computer's, kept in the window's storage (`punktown:beyondTasks`), and changes
the running checkouts at once, cutting no task short.

**API keys** lists the keys the computer's agents use, its terminals' too, with a bar for how much of
its quota for the month each has used. An agent uses its first key until the quota is gone, then the
next, and with none left its tasks wait (see
[the CLI](./cli.md#several-api-keys-each-with-a-quota)). `keyRing` in `@punktown/crib/keys` chooses,
going by the same files as **Cost in**. A key passes through the window once, as you add it. From then
on the window only names the key an agent is to use, and the app's Rust side puts it in that agent's
environment as it starts.

**Cost in** this month adds up what every agent on the computer has cost, its terminals' included,
split by agent, by API key, by critter or by what each call was for. It's what `punktown spending` says (see
[the CLI](./cli.md#what-your-agents-cost)), read from the same files through the app's Rust side.
`startCrewmate` meters every call its critter's agent makes (`metered` in
`@punktown/crib/spending`), so the small ones, such as chats, count beside the tasks. None of it
goes to the town: a task's own cost is there for the household to see, but the computer's bill is
its person's.

### Answering from the meadow

The terminal asks in the town as well as on its own screen, so anyone in the town can unblock an
agent from the meadow. With the critter's `blocked` status, its runner writes the critter's
`question`: what the agent wants to do (cut to 300 characters), whether it offers "always", and an
id of its own. The selected critter's card shows it with the answers on offer, but only while the
runner that asked is still beating, since nobody else could pass the answer on.

A player answers by setting the question's `answer`, in a transaction that does so only if the
question is still the one they saw and nobody has answered it yet. The rules hold that write to
the answer alone: the question must already be there and unanswered, everything else about it
stays as asked, and "always" only where the agent offered it. So the first answer to land wins.
The runner takes an answer only to the question it is waiting on, matched by id, and the next
status change clears the question. Whichever comes first, the terminal's answer or the meadow's,
is the one the agent gets.

A critter with no home, such as the sample household's Clover, has no agent to ask anything, so
the runner holding it stands in: it asks the sample question (`ask`), and once someone answers,
lets the critter stop waiting (`settle`). There's no agent to pass the answer on to, so the answer
ends its waiting task itself, in the same transaction: done if allowed, failed if not. That keeps
every write within what its writer may already do, so it works in a hosted town too, where
PunkTown's server may change a critter it holds but not a task.

### Looking finished work over

Reading and judging an agent's work is part of the job, so finished work waits for someone to look
it over. As a task ends, its runner writes the task's `report` in the same write: everything the
agent said after its last step (cut to 2,000 characters) when it finished, and otherwise why it
stopped, such as "Stopped before it finished." A task some earlier run left under way is failed
with a report saying its changes may be half made. The rules let a report be written only by the
write that ends its task, and never changed after.

The same write keeps what the work cost, in `spent`: how long the agent worked, start to end, in
seconds, and where the agent says so over ACP, the tokens its model used and what the work cost.
Each turn's tokens come once, with the agent's answer to that turn's prompt (`usage`), so they add
up. The cost comes as the session's running total in its `usage_update`s, so the last one stands.
Work sent back or tried again never counts an earlier try's spend: a try that picks the earlier
try's session up (see below) counts the running total less what the session had cost by then. `spendWords` and `spendOf` word it for the meadow, the
extension and the terminal. A task some earlier run left under way has no `spent`, since nobody saw
how long it ran.

A task awaits review (`awaitsReview`) when it is `done` or `failed`, has a report, and has no
`review`. Work no agent did, such as most of the sample household's, has no report and never asks.
Its critter is counted as waiting on someone, as a critter with a question is (`waitingCount`):
in the meadow it comes to the front of the village behind anyone who needs you, and the extension's
badge counts it. `waitingOn` lists each thing critters wait on, with a key that stays the same for
as long as that thing waits, which the extension's and the meadow's notifications are told and
taken away by, and the question itself, when it's one. The extension's notification answers it
with a button (`answerFromNotification`), writing the answer as `answerQuestion` does over
Firestore's lite build, and only for a critter with a home: a sample critter's answer is the whole
of its work, which the popup and the meadow do. `questionOfKey` finds the question from the key
alone, since Chrome may have stopped the background since it told.

Anyone in the town may review a task, once: the rules hold the write to the `review` alone, on a
finished task with a report and none yet, naming the signed-in person and stamped with the server's
time. A review is `accepted` or `returned`. Work returned gets a follow-up in the same transaction
(`TaskWrites.review`): a new task for the same critter whose title is what's left to do, first in
its queue (`firstOrder`), naming the task it follows up in `followUpOf`, which the rules check
exists and never let change. Each agent starts afresh, so when a runner takes up a follow-up it
tells the agent what the earlier task was, what its agent said, and what's left (`promptFor`). For
work that didn't finish, it also tells the agent to look at what was left before it starts, and
passes on a `message` the earlier agent never heard. A follow-up is done where its first try was
(`firstTryOf`, back along `followUpOf`): a crewmate carries on on that try's branch, in its worktree
if it was kept, rather than starting a branch of its own. Nothing is tried again unless someone
reviews it so.

A follow-up also picks up the conversation the earlier try's agent had, so the agent keeps what it
read, tried and ruled out, rather than spending the time and tokens to learn it again. As an agent
opens its session, its runner keeps it on the task (`session`: its id, and the command that started
the agent), in a write the rules allow once, while the work is under way (`TaskWrites.keepSession`).
A critter's home ties its work to one computer and checkout, so whoever runs the follow-up is where
the session was made. Its runner picks it up (`pickUp`) when the same agent does the follow-up:
by ACP's `session/resume` where the agent offers it, or else `session/load`, which replays the
conversation, none of which counts as the new try's work (`openSession`). The agent is then told
only what's new: that its work was sent back and what's left, or that it stopped before it finished
and should look at what it left. An agent that can do neither, or can't find the session any more,
starts a new one with the whole story, as before, and the person is told. What a picked-up session
cost before comes off what this try cost: what the agent said while it replayed, or else what the
earlier tries in it cost between them.

Tasks stored before reviews existed lack `report`, `review` and `followUpOf`. Each write that
changes a task reads it first and fills in whichever it lacks as `null`, so the rules' shape check,
which wants every field, holds for them too.

### Who the critter is

What someone says a critter is lives in `cribs/{cribId}/briefs/{critterId}`: the prompt, its
workstation, and who wrote it. The runner reads it once as each task starts (`postFor`), rather than
following it, so no task starts on a description it hasn't heard. If it can't be read, the task
fails and says so.

The rules let whoever holds the critter's lease write it, and while its runner isn't live, whoever
wrote it last. That alone isn't enough, because a runner says for itself which home it has, so
someone in the town could hold another person's critter while their computer is off. So a runner only
follows a prompt its own person wrote. One written by anybody else is passed over, and the critter
works at a writing desk until its person writes their own: they may have sat it there before it was
written over, so it's never given their files on someone else's say. For the same reason the rules let
nobody delete one. **Clear** writes it blank instead, which still says who cleared it.

The prompt reaches the agent as ACP's `systemPrompt`, for an agent that advertises it
(`sessionRole`). At a computer it's appended to the agent's own, which explains its tools. At a
writing desk it takes the place of the agent's own, if the agent allows that. Any other agent is told
at the head of the task's prompt.

At a writing desk the agent works in an empty folder, with `villageToolsOnly` set: Claude is told to
leave its own tools, and any MCP servers its person set up, off. Other agents can't be told that, so
they get the same treatment as one that only looks (`keptFrom`, `lookingMode`).

### When the critter works

A critter's schedule lives in `cribs/{cribId}/schedules/{critterId}`: its shifts, what someone last
asked for, the time zone the times are in, and who wrote it. A shift is some days of the week, some
times of day and the work to do. The rules hold it to the same people as who the critter is, and a
runner follows only its own person's.

The runner holding the critter does two things with it (`startScheduling`), as the town changes and
every `dutyTickSeconds`:

- **Works out what was asked.** **Set** writes the words as they were typed. The runner gives them to
  the critter's own agent with the schedule so far and the time where the person is, in an empty
  folder with no tools (`schedulePrompt`). The agent replies with the whole schedule as JSON, which is
  kept only if all of it can be read (`workedOutFrom`). Otherwise the ask keeps why not, for the card.
  It has `workOutWithinSeconds` (120).
- **Starts what's due.** Each shift keeps the last start that was seen to, `startedAtMs`. When a later
  one has passed (`shiftsDue`), the runner queues the shift's task and moves `startedAtMs` on in one
  transaction, so two runners never both start it. Only the latest start that has passed counts, so
  days of missed starts come to one.

A shift the agent left alone keeps its `startedAtMs`. A new or changed one counts from when the agent
was asked, so it never starts for a time that had already gone. A shift whose last task is still to
do waits.

### What the agent is doing

Each step an agent takes at its desk has a kind in ACP (reading, editing, searching, running a
command, fetching, thinking), and the terminal passes it on as the critter's `activity`, so the HUD
can say what it's doing, and the critter ponder while its agent thinks. Only the kind is stored, never the step itself, which can name files
and commands. A busy agent changes what it's doing every few seconds, so the terminal writes the
latest at most every `activityEverySeconds` (8) and only when it changes, which keeps it to a few
writes a minute while the agent works. A new status clears it.

The [town's tools](./town-tools.md) and the plugins' are different: the agent can only use them
through its critter, so each waits for the critter to walk to where it's used. The runner hosts both,
so every call comes to it first (`createErrands`):

1. It picks where the tool is used (`toolPlaceAt`): the nearest piece of the right kind that a
   critter can stand at and nobody else is using, or the work yard's own.
2. It plans the walk from wherever the critter has got to, round the walls and furniture, with the
   same path-finding the meadow draws (`@punktown/crib/ground`), which says how long it takes.
3. It writes the critter's `errand`: what the tool is called, the spot, and the seconds to get there.
   `workingAt` holds the piece's id. Every player's meadow walks the critter there to arrive on time
   (`arrivingIn`), however far away it was on their screen.
4. When the walk is over, the tool is used, and what it gives back goes to the agent.
5. The critter stays a moment in case the next tool is there too, then the runner sends it back to
   its desk.

Calls wait in one queue, as the critter has only one body, and so does a question for the household.
Only the tool's name is stored, never what it was given or gave back, but a tool that fails leaves
why, in up to 200 letters, for the critter to say over its head. A task that ends, or is stopped, drops
the walk with it.

A plugin's tools reach the agent the same way. The runner connects to the plugin's server, and hosts a
server of its own beside the town's tools that offers the same tools and passes each call on once the
critter is there (`createPluginRelay`). The sign-in's token stays with the runner.

### Asking another critter

An agent asks another critter something with `ask_critter`
([Town tools](./town-tools.md#asking-another-critter)), which is an errand like any other, to a spot
beside that critter's desk. Once there, the runner writes the question to
`cribs/{cribId}/consults/{critterId}`, under the critter asking. There's one document per critter,
which its next question writes over, so they never pile up, and `askId` tells one question from the
next.

The runner holding the critter asked follows the collection, and answers (`startAnswering`):

1. It lets the critter finish the tool in its hands, and keeps its next one waiting (`createCallers`).
2. It starts the critter's own agent in an empty folder with no tools, refusing whatever it asks to
   do. The agent gets the question, what the critter remembers, what it finished lately
   (`consultPrompt`), and its description if its own person wrote it.
3. It writes the answer, up to 1,500 characters, or that it couldn't.

The runner that asked hands the answer to its agent. After `answerWithinSeconds` (180) it gives up
and says so. An open question that old is over even if nobody closed it, as when a terminal quits.

Two things would leave critters waiting on each other for good, so neither can happen. A critter
that's out asking somebody something itself, or waiting for your answer, answers from where it
stands. And answering doesn't take one of the computer's turns to run an agent, since the critter
asking already holds one.

Nothing is written about where the critter asked stands. Every player's meadow reads the open
question and has it at its desk, turned to its visitor. The rules let only whoever runs a critter ask
as it, and only whoever runs the critter asked answer, once.

A critter on a break uses built furniture the same way: a bed to nap in, a snack table, a toy
chest, television, pool table or swimming pool to play, a fish tank or terrarium to watch, a tea
table, or an armchair, sofa or beanbag to get cosy in, and the bathroom's shower or bath, towel rail and basin to wash.

Someone can also send a critter to a piece from its card, to watch the television or prepare food,
say. The order waits in `cribs/{cribId}/orders/{critterId}` until the critter is free: for a
critter with an agent, between its agent's tasks, so the next task waits while it's away. The
runner holding the critter's lease sets the order off, writing the minute it started and how long
it lasts with a snapshot of the critter's needs, in one transaction that checks the order hasn't
changed since. From then on every player replays it, as they replay a meal.

### Who works for whom

One critter working for another is a document of its own, `cribs/{cribId}/hires/{manager}_{hired}`,
with the job, and an answer from each side. Nothing in it says the critter is hired: it is once both
answers agree (`hireStanding`), it's turned down as soon as either doesn't, and until then it's an
offer. A pair keeps one document, which the next offer writes over, and `offerId` tells one offer
from the next.

Each side's answer is written by the runner holding that critter (`startHiring`):

1. It takes up offers its critter hasn't answered, one at a time, first come first served.
2. An offer that couldn't stand, such as one that would have a critter manage somebody it works
   for, it turns down with the reason (`whyNotHire`), without a turn of the agent.
3. Otherwise it asks the critter's own agent, in an empty folder with no tools (`hirePrompt`): the
   job, who the two of them are, and the managers or team it has already. The agent answers with
   whether it agrees and why. A reply that says neither is a no.

Deciding doesn't take one of the computer's turns to run an agent, since the critter offering may
hold one while it waits. The rules let anyone in the town offer a job or end one, only whoever runs
a critter answer for it, and only an offer made by a manager's own agent come with the manager's
answer.

### Sharing a job out

A task whose critter manages others tells its agent who they are, what each does, and to share the
work out only if it's too big or too vague for one agent (`promptFor`). Each part it gives out is a
task like any other, in the queue of the critter that has it, with two more fields, set as it's
queued and kept by the rules: `partOf`, the job it's a part of, and `instructions`, what its agent
needs to know besides the title. The rules let a part be queued only by the runner holding the
manager, under a job of that manager's which is under way, for a critter that works for it.

A manager's agent never sits waiting, since that would hold one of its computer's turns to run an
agent, perhaps the one a part needs:

1. When its turn ends with parts still to come in, its job goes back to `queued`, keeping the
   agent's `session`, what it said and what it has cost so far. Its critter is free.
2. `nextTask` passes the job over (`waitsForParts`) until every part is settled: done, failed, or
   held up for good behind work that didn't finish. A message from a person wakes it sooner.
3. The runner takes the job up again in the same session (`session/load` or `session/resume`) and
   prompts the agent with how each part came out (`partsNews`). An agent that can't pick its session
   up is given the whole job afresh, with the same news.
4. The agent finishes the job, or sends parts back or gives out more, and ends its turn again.

A part's report goes to the manager, so it doesn't wait for a person to look it over
(`awaitsReview`). A part with a pull request does once the job at the top is over, since the rules
let nobody but a person merge one, and so does a part that ended after that job did, which no agent
is left to read.

Stopping a job stops all of it. The manager's runner takes back the parts nobody has started and
asks for the rest to stop, and each of those does the same for its own parts. A job that a runner
left behind goes back in the queue if it has parts, rather than fail, since the parts carry on
without it.

`delegationSettings` in `@punktown/models` holds the limits: 20 parts to a job, and work handed down
4 times. Tasks stored before this lack `partOf` and `instructions`, which read as `null`, and each
write fills them in.

### Hooks

Some furniture shows things from outside the town: a calendar what's on today, a letterbox how
many letters wait, a potted plant how well something is going. Each is a hook, and an agent wires
it up through the [town's tools](./town-tools.md), finding the value with whatever else it can reach
and writing it to the town's `hooks` collection. It records how it wired the hook up and how often
it should be looked up again (`everyMinutes`, at least hourly), as whoever runs it. Every player
sees the hook at once, and taking the piece away clears it.

Clicking a piece in Live mode opens its card, which writes out what each hook shows and asks a
critter with an agent to wire one up, as a task on its queue. While a hook's critter is running in
a terminal or the desktop app, its runner queues it a task to look the hook up again whenever it's
due (`hooksDue`, through `createHookAsker`), unless it's a terminal started with `--no-refresh` or
the desktop app has refreshes turned off. Only the runner holding the critter asks,
and never while one such task is still to do, so the same refresh is never queued twice.

### Views

A [view](./views.md) shows what a plugin holds on a piece of furniture. Its critter's agent builds it
once, as a recipe in the town's `views` collection, and from then on the runner holding that critter
reads it with no agent (`startViewKeeping`): it calls the recipe's tools, works its expressions out
and writes what they give to `viewReadings`, which only an open card follows. A reading that fails
is tried again after five minutes, and one that fails because the service changed how it answers
twice running queues its critter a task to mend it, at most once a day.

Only the person whose critter built a view can write its recipe or its readings, since the recipe is
what calls tools with their sign-ins. Anyone in the town can take a view down, or ask for it to be
read now or for an older page of a chat, by leaving a document in `viewAsks` that the runner
answers. So asking can only ever have the recipe that's there read again.

### Kanban boards

A kanban board, from Buy mode's work aisle, keeps cards in columns (To do, Doing and Done
until an agent sets its own) and, if it likes, in swim lanes across them. Agents keep it through
the town's tools: they read it whole, lay out its columns and lanes, and add, change, move and take
away cards, as whoever runs them. A board's layout is one document in the town's `boards`
collection, under the piece's id, and each card its own document in `cards`, so two agents adding
cards at once never write over each other. The rules hold a board to six columns and six lanes of
a word or two each, and a card to a line and a paragraph's note, on a board standing in the town.

The meadow shows each card as a sticky note on the board, as many as fit, and says how many more a
column holds. Clicking the board in Live mode writes it out in full, with whose agent is on each
card. Players read it there; to change it, they ask a critter from its card. Taking the board away
takes its cards with it.

A board can be kept somewhere else, such as a Notion database, and copied here. PunkTown never
reaches Notion itself and keeps no sign-in for it: a critter's agent reads the board there with its
own tools, such as a Notion plugin, and copies it onto the town's board whole (`copy_board`),
recording where it's kept (`keptIn`), how it copied it and how often to copy it again. The copy
replaces the board's layout and cards in one write, so it's never seen half copied. From then on
the board is changed where it's kept, and the board tools here turn changes back, saying so; its
critter's terminal copies it again when it's due, as it looks hooks up again. The board's card
links to where it's kept and asks a critter to copy it again; a board kept here offers to keep it
somewhere else, from the address a player pastes. `keep_board_here` brings it back.

### Filing cabinets

A filing cabinet keeps notes: named sheets of text, up to about a long page each and 50 to a
cabinet, that agents file for each other and the household to read, such as how a project
releases or what was decided. Each is a document in `cribs/{cribId}/sheets`, stamped with who
wrote it and when, and the rules keep it in a piece standing in the town. Agents file, read, rewrite
and take notes away with the town's tools; players read them in the cabinet's card, each folded to
its title.

A note can be a copy of a page kept elsewhere, such as in Notion, the same way a board can: an
agent reads the page with its own tools and files it with `copy_note`, saying where it's kept, how
it copied it and how often to copy it again. A copied note is changed where it's kept, so
`write_note` turns rewrites back, and its critter's terminal copies it again when it's due. From
the cabinet's card, a player pastes a page's address and asks a critter to file a copy of it.
`keep_note_here` keeps a copied note in the town from then on. Taking the cabinet away takes its
notes with it.

### Whiteboards

A whiteboard keeps diagrams agents draw in [Mermaid](https://mermaid.js.org/): how a system fits
together, a plan's steps, who calls whom. Each diagram is a sheet like a note, its text the Mermaid
source, kept in the whiteboard. Agents read, draw, redraw and erase them with the town's tools,
which check the source starts with a kind of diagram Mermaid knows. The browser draws them: the
whiteboard in the meadow shows the one drawn last, and its card shows every one in full, or its
source when Mermaid can't draw it. Mermaid is large, so the web app loads it only when a whiteboard
has something to draw, and it draws at its strictest, leaving out scripts and links whatever an
agent wrote.

### The village

What the household builds is stored as what they asked for and nothing else: which plots of a fixed,
uneven grid are land, which are paved, and which have a block on them, how high up, in what shape and
colour (`cribs/{cribId}/plans/main`). Everyone looking works the rest out for themselves, the same way
every time: the shore, walls, doors, roofs, arches and what grows round them. So a stroke of building
is a tiny write, and the buildings can be improved without changing anything stored.

Runners work out what matters to a walk from the same plan, in `@punktown/crib/ground`: which walls are
in the way, where the doors are, and what's land and what's sea. The household's own things (desks,
the task board, the picnic table) are laid out on whatever land there is by `yardOf`, which gives each
its own liking for every plot. Building on one plot moves the thing that stood there and hardly
anything else, nothing is ever put where a critter couldn't reach it, and nobody writes any of it down.

Each stroke is a transaction, asked again of the plan as it's stored, so two people can build at once.
Undo makes the opposite change, but only to entries nobody has touched since.

### The garden

Finished work leaves a mark: every task done in the last week blooms as a flower in a raised bed
of its own, so a busy week shows as a fuller garden. A flower takes the patch its task's
id points to, older flowers choosing first, so it stays put as new ones come up, and every player
sees the same bed. When there are more than the bed holds, the newest bloom.

While it works, an agent can leave a keepsake of the task through the town's tools
(`leave_keepsake`): something lasting it made, such as a saved file, a Notion page, a database
record or a pull request. A keepsake is written once, as whoever runs the agent, into the town's
`keepsakes` collection, and its flower carries a paper tag. Clicking a flower in Live mode opens
its card: the work, who finished it and when, and each keepsake, opened in a new tab if it's on
the web or shown as a path to copy if it's a file. Only `http` and `https` addresses are ever
links, which the rules insist on too.

### Treasures

The town keeps two tallies, in `tallies/main`: tasks done, and finished work looked over. Each
treasure turns up when one of them reaches its milestone (`treasureFinds` in `@punktown/models`).
Counting care as well as work means looking work over finds treasures too, not only getting more
done.

A tally moves only by what the same write does to a task, as the purse does: one `done` as a task
moves to done, and one `lookedOver` as a review appears on a task. A task is done once and reviewed
once, so each counts once. The write that ends a task (`TaskWrites.end`), answering a sample
critter's question (`answerQuestion`), and the write that looks work over (`TaskWrites.review`)
each count beside what they change, in the same transaction. Every writer moves its own tally by
one, from whatever is stored by then, so two counted at once both count. A town that has counted
nothing has no tallies yet, and its first count writes them; nobody deletes them.

Which treasures a town has found follows from its tallies (`foundTreasures`), so nothing else is
stored for them. A treasure goes down as a piece of furniture whose id is its own kind, so there's
only ever one of each, and the rules let it be placed, free, only once the tally behind it has
reached its milestone. It has no price, so the purse can neither sell one nor refund it. The meadow
says what turned up when it sees the tallies cross a milestone (`newlyFound`), naming the critter
whose task was counted last.

## Tuning

Every interval and limit above lives in `runnerSettings` in `@punktown/models`, each documented
with what it trades. Shorter intervals cost more writes from every open tab; longer ones make
handovers slower and leave the clock running longer after everyone has gone. Today one tab running
three critters writes about 330 times an hour: 180 heartbeats, 120 clock stamps and 30 saved
needs. The rules read `staleAfterSeconds`, so changing that one needs the rules deployed too, and
the models tests check the values still fit together.

## Hosted towns

A hosted town is run by PunkTown's server, so life goes on in it with nobody there. Players' tabs
only watch it. A terminal still runs its own checkout's critter, since the server has no checkout.

The server signs in as PunkTown's own account, `punktown-server`, with a token it mints for itself
through the Firebase Admin SDK, carrying the `server` claim. Nobody signing in with Google can
carry that claim. From there it uses the same client SDK and the same `runCrib` as the terminal,
so every write it makes goes through the same rules, judged by the same server clock. The Admin SDK
could write past the rules, but the rules are what keep two runners from running one critter.

It follows the list of hosted towns and runs each one with a runner of its own, of kind `server`,
offering the critters with no home and room for as many as a town can hold (`serverCapacity`).
That runner does what `runnerDuties` gives it, as any other does: it keeps the clock, claims the
critters and saves their needs.

- **Leaving.** When an owner goes back to their own computers, the town drops off the list and the
  server leaves it at once, so the tabs take the critters over straight away.
- **Failing.** A town whose watch fails for any other reason, such as a dropped connection, is
  tried again 30 seconds later, and the rest keep running.
- **Stopping.** Stopping the server leaves every town. A server that dies without stopping loses
  its critters the way any runner does, when its heartbeats lapse.

The rules let the server do only what running a town takes. It may:

- list and read the towns chosen to be hosted, and no others;
- keep a hosted town's clock running, or start it again from where it stopped, paused or playing as
  the players left it, but never set it;
- write only `server` runners, which nobody else may write, and always take its own away;
- take leases, read critters and tasks, and change what a critter it holds is doing;
- keep itself on the roster of servers, and clear away one that stopped beating.

It can't read a town's members, plan, furniture or chats, or write anything a player writes.

### Sharing between servers

More than one server can run at once, and they share the hosted towns out between them, so each
runs only its share. Each server writes itself onto a roster, `servers/{serverId}`, and beats there
as a runner does in a town (`heartbeatSeconds`). A server counts while it beat within
`staleAfterSeconds` of the reader's own last beat. Both stamps come from the database's clock, so
no server's own clock decides another is gone.

Each town goes to whichever running server wants it most (rendezvous hashing: a hash of the
server's id and the town's, highest wins). Every server works that out on its own from the same
roster, so they agree without talking, and a change moves only what it must: a server joining
takes only the towns it now wants most, and one leaving hands on only its own.

- **Starting.** A server hosts nothing until it knows both which towns are hosted and who else is
  running, so it never runs every town for a moment.
- **Changing hands.** When a town moves, its old server leaves it, freeing its critters at once,
  and its new one starts it. Two servers may run one town for a moment while their rosters
  catch up, which the leases keep safe, as they do for any two runners.
- **Stopping.** A server that stops takes itself off the roster, so the others take its towns on at
  once. One that dies drops off once its beats lapse, and the others clear its entry away after
  `forgetAfterSeconds`.

Only the servers can read or write the roster, and nobody else learns how many there are.

### Trying it out

Until billing exists, the `hosted` claim is handed out from the server's workspace, with the
project's credentials (or against the emulators, with `VITE_FIREBASE_EMULATORS=true`):

```sh
npm run grant-hosting --workspace @punktown/server -- <uid or email> [--revoke]
```

The server runs locally against the emulators with
`VITE_FIREBASE_EMULATORS=true npm run serve --workspace @punktown/server`. It reads the same
`VITE_FIREBASE_*` settings as the web app.

### Running it on Google Cloud

The server is built into an image by `Dockerfile.server`, from the repository's root:

```sh
docker build --file Dockerfile.server --tag punktown-server .
```

The image bundles PunkTown's own packages and installs only the two Firebase SDKs. It reads the
same `VITE_FIREBASE_*` settings as the web app, and `docker stop` sends the SIGTERM that makes it
leave its towns.

The `Deploy server` workflow pushes the image to Artifact Registry and runs it as a Cloud Run
worker pool, `punktown-server`, in `us-central1`, near the Firestore database. A worker pool suits
it because the server answers no requests: it keeps one instance running, and a new deploy
stops the old one with SIGTERM. More instances share the towns out between them (see
[Sharing between servers](#sharing-between-servers)).

Deploying is off. Until the `DEPLOY_SERVER` repository variable is `true`, a pull request that
touches the server only builds its image, and nothing deploys. Turning it on takes these steps,
done once by hand in the `cribbit-app` project (PunkTown's, from when it was called Cribbit, since a
project's ID can't be changed):

1. Enable the Cloud Run and Artifact Registry APIs (`run.googleapis.com`,
   `artifactregistry.googleapis.com`).
2. Make a Docker repository named `punktown` in Artifact Registry, in `us-central1`.
3. Make the `punktown-server` service account the server runs as, and give it
   `roles/iam.serviceAccountTokenCreator` on itself. The Admin SDK signs the server's custom token
   with it. It needs no Firestore role, because it reaches Firestore as the `punktown-server` user,
   under the rules.
4. Give the deploy account, `github-deploy`, `roles/run.admin`, `roles/artifactregistry.writer`,
   and `roles/iam.serviceAccountUser` on `punktown-server`.
5. Make a `punktown-server` environment in the repository's settings, and set the `DEPLOY_SERVER`
   repository variable to `true`. The next push to `master` that touches the server deploys it,
   or run the workflow by hand.

### Still to come for hosted towns

- **Billing.** A subscription sets the `hosted` claim on its owner, and lapsing clears it and turns
  the owner's towns back to local. The server runs every town marked hosted, so billing is what
  ends hosting, not the server.
- **Agents.** The server runs critters' lives but not their agents yet. That needs a checkout and a
  sandbox for each task on the server.
