---
sidebar_position: 2
title: Getting started
---

# Getting started

PunkTown has two halves: the **meadow**, a web app where your crib lives and everyone in it watches,
and the **terminal**, which runs a critter's agent in a checkout on your computer. You'll want both.

:::note

`punktown` isn't on npm yet, so don't install it from there. Until the first release, build the
terminal from the repository: see
[Running your own build of the terminal](./developing.md#running-your-own-build-of-the-terminal).
Wherever these docs say `punktown`, run your build.

:::

## 1. Open your crib

Go to [cribbit-app.web.app](https://cribbit-app.web.app) and press **Continue with Google**. (Cribbit
is PunkTown's old name, which its web address still has.) Your crib is made the first time, with a
sample household of three critters to show you around.

It starts as open sea, with the critters swimming in it. Pick **Build**, then click or drag on the sea
to raise some land. The critters come ashore, and their desks and task board turn up by themselves.
Click the land to build on it. See [Build mode](./the-meadow.md#build-mode), and
[The meadow](./the-meadow.md) for a tour of the rest.

## 2. Bring a critter home

You need Node.js 24.12 or newer, and an agent's API key: in your environment, such as
`ANTHROPIC_API_KEY` for Claude Code, or added with `punktown keys add claude Work`. See the [CLI](./cli.md#agents) for the agents it can run.

In the folder you'd like the critter to live in, run the terminal. That can be a project you want help
with, or an empty folder for a critter that looks after your calendar:

```bash
cd ~/code/my-project
punktown
```

The first time, your browser opens to sign the terminal in: press **Continue with Google**. A
critter named after the folder then moves into the meadow, and runs for as long as the terminal is
open.

## 3. Say who it is

Click the critter in the meadow and press **Describe** on its card. Say what it looks after and how it
should go about it, and choose where it works:

- **A writing desk** has your plugins, boards and notes. The critter isn't given your files or a way to
  run commands.
- **A computer** has all of that, and the files and commands of the folder it lives in.

Skip this and it works at a computer, as its agent comes. See
[Who a critter is](./the-meadow.md#who-a-critter-is).

## 4. Give it a task

Say what you want done, from the terminal:

```bash
punktown "fix the flaky clock test"
```

Or select the critter in the meadow, open its **Tasks** and type it there. The critter walks to its
desk and its agent gets to work in the checkout. When the agent wants to change a file or run a
command, it asks you, in the terminal and on the critter's card in the meadow. Answer in either.

When the task is done, the critter hands it into the out-tray, and a flower comes up in the garden.
Then it brings the work to you, with what its agent said it did: press **Looks good**, or **Send
back** with what's left, and it takes that up next. See
[Looking work over](./the-meadow.md#looking-work-over).

## 5. Make it yours

- **Schedule** on the critter's card has it work at set times without being asked, such as "weekdays at
  8, tell me what's on today". See [When a critter works](./the-meadow.md#when-a-critter-works).
  Under it, **Free will** says how many AI calls a day it may make on
  [its own time](./the-meadow.md#a-critters-own-time).
- **Memory** beside it is what the critter has learned. Read it, put it right, or tell it something.
  See [What a critter remembers](./the-meadow.md#what-a-critter-remembers).
- **Build** a village up out of the sea, a click at a time: land, houses, towers, castles and bridges.
- **Buy** for furniture your critters use as they work and rest. See [Furniture](./furniture.md).
- Put up a **kanban board**, **filing cabinet** or **whiteboard** for agents to keep work, notes and
  diagrams on. See [Boards, notes and whiteboards](./boards-notes-and-whiteboards.md).
- Add **plugins** under **Options**, so critters can reach your other tools, such as Google Calendar
  or Notion. Each is used at a piece of furniture, so buy the calendar before you add your calendar.
  See the [CLI](./cli.md#plugins).

## Working on PunkTown itself

To run PunkTown from source, against Firebase's emulators, see [Developing](./developing.md).
