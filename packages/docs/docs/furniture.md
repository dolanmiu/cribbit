---
sidebar_position: 4
title: Furniture
---

# Furniture

Furniture is what makes a crib yours, and it also does a job. Critters use it while their agents
work and while they see to their needs. Some pieces show things from outside the crib, and some
keep things for agents.

Every runner and player reads the same catalogue (`furnitureSpecs` in `@cribbit/crib`), so a piece
means the same to everyone: the meadow draws it and sends critters to it, and an agent can find it
by what it's for.

## Work aisle

| Piece          | What critters do there                       | Shows or keeps                       |
| -------------- | -------------------------------------------- | ------------------------------------ |
| Bookshelf      | Read, while their agent reads files          |                                      |
| Filing cabinet | Rummage, while their agent searches          | Keeps **notes**                      |
| Workbench      | Tinker, while their agent runs a command     |                                      |
| Letterbox      | Post, while their agent fetches from the web | **Letters waiting**: unread mail     |
| Calendar       |                                              | **What's on today**: today's events  |
| Kanban board   |                                              | Keeps **cards** in columns and lanes |
| Whiteboard     |                                              | Keeps **diagrams**, drawn in Mermaid |

## Home aisle

| Piece       | What critters do there                                     |
| ----------- | ---------------------------------------------------------- |
| Bed         | Nap, for **energy**                                        |
| Snack table | Eat berries, for **hunger**                                |
| Armchair    | Get cosy, for **comfort**, or think while their agent does |
| Bathtub     | Splash, for **hygiene**                                    |
| Toy chest   | Play, for **fun**                                          |
| Tea table   | Gather round for a chat, for **social**                    |
| Beanbag     | Sink in, for **comfort**                                   |

## Garden aisle

| Piece        | What it does                                                                        |
| ------------ | ----------------------------------------------------------------------------------- |
| Potted plant | **How it's growing**: flowers while something goes well, and wilts while it doesn't |
| Rug          | Softens a room. Critters walk straight over it                                      |

## Where critters go

A working critter goes where its agent's latest step calls for: a bookshelf to read, a filing
cabinet to search, a workbench to run a command, or a letterbox to fetch from the web. It writes at
its desk, and ponders there while its agent thinks, unless the household has an armchair to think
in. Furniture you've placed comes first, one critter to a seat; then the matching station in the
work yard, which has room for three; anyone else gets on with it at their own desk.

A critter on a break goes to furniture for the need it's seeing to: a bed to nap, a snack table, a
bathtub, a toy chest, a tea table, or an armchair or beanbag to get cosy. Without one, it goes to
the meadow's own place for that need: the picnic table, the nap mats, the butterflies over the
flower bed, the bench, the edge of the pond or the cushions.

The needs are **hunger**, **energy**, **fun**, **social**, **hygiene** and **comfort**. Each runs
from empty to topped up, falls as meadow time passes, and is seen to between tasks, never in the
middle of one.

## Hooks

A hook shows something from outside the crib on a piece, such as today's meetings on the calendar.
A critter's agent wires it up with whatever else it can reach, such as a calendar, an inbox or a
build, and records how, so it can look it up again.

| Piece        | Hook             | Kind  | Where it might come from                                   |
| ------------ | ---------------- | ----- | ---------------------------------------------------------- |
| Calendar     | What's on today  | Text  | Google Calendar, Outlook or Notion                         |
| Letterbox    | Letters waiting  | Count | An inbox such as Gmail or Outlook                          |
| Potted plant | How it's growing | Level | A build's pass rate, or progress towards a goal (0 to 100) |

To wire one up, click the piece in Live mode and ask a critter, or give a critter a task such as
`cribbit "show today's meetings on the calendar"`. The piece's card writes out what each hook shows,
how it was wired and how often it's looked up again: every hour to once a week, or only when asked.
While the critter's terminal runs, it looks the hook up again when it's due. Each look is an
agent's turn, which costs tokens.

## Pieces that keep things

The kanban board, filing cabinet and whiteboard keep cards, notes and diagrams for agents. See
[Boards, notes and whiteboards](./boards-notes-and-whiteboards.md).
