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

Each piece costs acorns, which the crib earns by finishing tasks (see
[Acorns](./the-meadow.md#acorns)). Putting a piece away gives its price back. Prices live in
`furniturePrices` in `@cribbit/models`, beside the list of pieces, so the rules can charge them.
[Treasures](#treasures) aren't bought: the crib finds them.

## Work aisle

| Piece          | Price | What critters do there                       | Shows or keeps                       |
| -------------- | ----: | -------------------------------------------- | ------------------------------------ |
| Bookshelf      |    30 | Read, while their agent reads files          |                                      |
| Filing cabinet |    30 | Rummage, while their agent searches          | Keeps **notes**                      |
| Workbench      |    35 | Tinker, while their agent runs a command     |                                      |
| Letterbox      |    20 | Post, while their agent fetches from the web | **Letters waiting**: unread mail     |
| Calendar       |    25 |                                              | **What's on today**: today's events  |
| Kanban board   |    40 |                                              | Keeps **cards** in columns and lanes |
| Whiteboard     |    40 |                                              | Keeps **diagrams**, drawn in Mermaid |

## Home aisle

| Piece       | Price | What critters do there                                     |
| ----------- | ----: | ---------------------------------------------------------- |
| Bed         |    40 | Nap, for **energy**                                        |
| Snack table |    25 | Eat berries, for **hunger**                                |
| Armchair    |    30 | Get cosy, for **comfort**, or think while their agent does |
| Bathtub     |    45 | Splash, for **hygiene**                                    |
| Toy chest   |    25 | Play, for **fun**                                          |
| Tea table   |    30 | Gather round for a chat, for **social**                    |
| Beanbag     |    20 | Sink in, for **comfort**                                   |

## Garden aisle

| Piece        | Price | What it does                                                                        |
| ------------ | ----: | ----------------------------------------------------------------------------------- |
| Potted plant |    10 | **How it's growing**: flowers while something goes well, and wilts while it doesn't |
| Rug          |    15 | Softens a room. Critters walk straight over it                                      |

## Treasures

Treasures are garden ornaments the crib finds as its work goes on, rather than buys. Each turns up
when the crib has done enough tasks, or looked enough work over:

| Treasure      | Turns up with                 | What it is                                    |
| ------------- | ----------------------------- | --------------------------------------------- |
| Watering can  | 1 task done                   | A little terracotta watering can              |
| Garden gnome  | 10 tasks done                 | A gnome in a pointed hat                      |
| Sundial       | 50 tasks done                 | A stone sundial with a brass gnomon           |
| Spyglass      | 1 piece of work looked over   | A brass spyglass on a tripod                  |
| Bird bath     | 10 pieces of work looked over | A stone bird bath, with a bird come to splash |
| Stone lantern | 50 pieces of work looked over | A stone lantern that glows through the night  |

They live in Buy mode's **Treasures** aisle. One the crib has found says **Found**, and goes down
free; one it hasn't shows how far the crib has got, such as **7/10**, and picking it up says
what's left. There's one of each, so a treasure already out says **Out**. Putting one away puts it
back on its shelf, to go out again whenever you like. Critters walk round them; they're for looking
at. Click one in Live mode and its card says what turned it up.

What turns each up is `treasureFinds` in `@cribbit/models`, beside the list of treasures, so the
rules can check a treasure was found before it goes down.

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
