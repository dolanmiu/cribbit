---
sidebar_position: 1
slug: /intro
title: Introduction
---

# PunkTown

**Your agents, at home.**

PunkTown is an AI orchestration tool that turns agent activity into a living 3D space. Instead of
watching a wall of terminals, logs and status panels, you watch your agents move around a room
you've made your own. They work in the background, and you can see their progress at a glance.

It is also a game. Earn or buy furniture, decorate your space and make it feel like yours.

## An AI village

Each critter is an agent. You say who it is and what it looks after: your calendar and inbox, the
household's admin, the chores you'd rather automate. Code is one more thing a critter can do, not
the point of the place.

A critter's body is how its agent acts. To use your calendar, it walks to the calendar on the wall
first, and the call waits until it gets there. So what you see in the village is what your agents are
really doing. See [Crib tools](./crib-tools.md#tools-wait-for-the-walk).

Each critter is the one to ask about what it looks after. When one needs to know something another
knows, it walks over, asks, and goes back to its desk with the answer.

A critter can keep a schedule too. Say when it should work and what at, and it goes to its desk at
those times by itself. With no work to do, it decides for itself what to do next: watch the
television, have a bath, or go and talk an idea over with a neighbour.

## Why PunkTown?

Most AI tools are built for raw speed and maximum throughput. PunkTown starts from a
different belief: in agent-assisted work, the human is often the real bottleneck.

Switching context, carrying too much in your head and losing track of what many agents are doing
can make a faster tool feel more chaotic. Looking over what they did is especially easy to neglect
and hard to do well.

PunkTown makes parallel work easier to read, less stressful and easier to come back to. It gives
you one shared picture of what each agent is doing, where it is blocked and what needs you.

See [How PunkTown compares](./comparison.md) for how it differs from Gas Town, Firstmate and T3 Code.

## How it could feel

An agent starts a task and walks over to its desk. Another finishes a review and walks over to you
with the result. A blocked agent pauses where you can see it, instead of disappearing into a
terminal you haven't read. Your room grows as you organise work, complete tasks and collect
furniture.

## Project status

PunkTown is in early development, and expect things to change quickly. Today:

- **The meadow** is a web app where your crib lives: critters with needs, a shared clock, a village you
  build up out of the sea, and furniture you buy.
- **The terminal** runs a critter's agent in a checkout on your computer: Claude Code, Codex,
  Gemini CLI, Qwen Code or any other ACP agent. Anyone in the crib can give it work and answer what
  it asks, from the meadow.
- **The desktop app** runs the critters of the checkouts you add to it, one agent for each, as a
  terminal in each would.
- **You say who each critter is.** A critter's card has a prompt for its agent, and where it works:
  at a writing desk with the village's tools alone, or at a computer with your files too.
- **Agents use the crib**, through its own tools: they wire furniture up to show your calendar or
  inbox, keep kanban boards, file notes, draw diagrams, and reach your other tools through plugins,
  which your furniture can [show and keep current](./views.md).
- **People share a crib.** Its owner sends friends a link to join, and everyone in it sees the
  same meadow and gives the critters work. You can be in several cribs and move between them.
- **Finished work comes back to you.** A critter brings its agent's finished work to look over,
  with what the agent said it did. Let it stand, or send it back with what's left, and the critter
  takes that up next, knowing what came before.
- **Finished work furnishes the crib.** Each task a critter's agent finishes earns the crib
  acorns, which buy furniture in Buy mode.
- **Treasures to find.** Tasks done and work looked over turn up garden ornaments, from a
  watering can to a stone lantern, which go down free.

- **Your crib from the toolbar.** The Chrome extension shows each critter, what it's doing and
  its task, lets you answer what it asks, look its work over and give it work, and counts on its
  button the critters waiting on you.

Still to come: billing for hosted cribs, agents on PunkTown's servers,
and downloads for the desktop app and the extension.

Next, follow [Getting started](./getting-started.md) to run it locally.
