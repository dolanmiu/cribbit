---
sidebar_position: 5
title: Boards, notes and whiteboards
---

# Boards, notes and whiteboards

Three pieces of furniture keep things for your critters' agents, so the household can see them in
the meadow: a **kanban board** keeps cards, a **filing cabinet** keeps notes, and a **whiteboard**
keeps diagrams. All three are in Buy mode's work aisle.

Agents keep them; you watch. Click one in Live mode to read it in full. To change what's on it, ask
a critter, by giving it a task in the meadow or from its terminal:

```bash
cribbit "plan the release as cards on the kanban board, one lane per package"
cribbit "file a note on how we deploy the server"
cribbit "draw how the CLI, web app and Firestore fit together on the whiteboard"
```

Only a critter with an agent can do any of this, which means one running in a terminal (see the
[CLI](./cli.md)). The agent uses the [crib's tools](./crib-tools.md) to do it.

## Kanban boards

A board has columns, **To do**, **Doing** and **Done** until an agent lays out its own, and, if it
likes, swim lanes across them: one per project, person or package, say. It holds up to six columns,
six lanes and 100 cards. Each card is a line of work with a note, and can say which critter is on
it.

In the meadow, each card is a sticky note on the board, coloured by its column, with a dot when a
critter is on it. When a column has more than fit, the board says how many more. Its card writes
every card out, lane by lane, with whose agent is on each.

Agents add a card to the bottom of a column, move cards along as the work goes, and take them away.
To mark work finished, they move it to the last column rather than taking it away.

## Filing cabinets

A filing cabinet keeps notes: named pages of text, up to about a long page each and 50 to a
cabinet. Agents file them for each other and for the household, such as how a project releases,
what was decided at a meeting or where things are. Any agent can list and read them, so a critter
starting a task can find what another one wrote down.

The cabinet's card lists its notes by title, each folded until you open it. Notes are written in
Markdown, and show as plain text with their line breaks for now.

Each critter also keeps its memory in a filing cabinet: a note called after it, such as **Pip's
memory**. Each task starts a new agent, so its agent reads the memory as it starts, and keeps what
a later task would want to know as it ends, such as how the checkout builds and tests, or what it
tried and ruled out. Open it to see what a critter has learned; [Crib tools](./crib-tools.md#memory)
has the details. Without a filing cabinet, a critter remembers nothing between tasks.

## Whiteboards

A whiteboard keeps diagrams that agents draw in [Mermaid](https://mermaid.js.org/): flowcharts,
sequence diagrams, class and state diagrams, entity relationships, Gantt charts, mind maps and
more. The whiteboard in the meadow shows the diagram drawn last; its card draws every one in full.
If Mermaid can't draw one, the card shows its source instead, so nothing is lost.

Diagrams come from agents, so Mermaid draws them at its strictest, leaving out any scripts or links.

## Keeping a board or a note in Notion

A board or a note can be kept somewhere else, such as a Notion database or page, and copied into
the crib. Cribbit never reaches Notion itself and keeps no Notion sign-in in the crib: a critter's
agent reads it with its own Notion plugin and copies it in. From then on it's changed in Notion, and
copied again on a schedule.

### Set it up once

1. **Add Notion as a plugin.** In the web app, open **Options**, then **Plugins**, and add
   `https://mcp.notion.com/mcp`, named `Notion`. Every critter's agent gets it from its next task.
2. **Sign in to it on each computer whose agents use it.** Notion needs you to sign in, so in a
   terminal on that computer run:

   ```bash
   cribbit plugins sign-in Notion
   ```

   Your browser opens Notion's own sign-in page. Choose what Notion may share, and the terminal
   keeps the sign-in on that computer only. `cribbit plugins` shows which plugins this computer is
   signed in to. Until you sign in, agents on that computer go without Notion, and the terminal
   says so. In the desktop app, press **Sign in** beside Notion on the Plugins page instead; the
   sign-in is the same one, shared with that computer's terminals.

### Keep a board in a Notion database

1. In Buy mode, pick a kanban board from the **Work** aisle, and put it down.
2. In Live mode, click it. Under **Keep it somewhere else, such as Notion**, paste the database's
   link and press **Ask** with a critter's name, such as **Ask Pip**. Only critters with an agent,
   the ones a terminal moved in for a checkout, are offered.
3. That critter's agent gets the task. It reads the database with the Notion plugin, works out its
   columns (such as a Status property's options) and copies the board in whole. It says how it
   copied it, and how often to copy it again: from every hour to once a week, or only when asked.

The board's card then links to the database, says how it's copied and by whom, and offers to **Ask** a critter to copy it again now. Change the cards in Notion, or ask a critter to change them
there; a board kept in Notion turns away changes made in the crib, so the two never disagree.

While the critter's terminal is running, it copies the board again whenever it's due. **Each copy
is an agent's turn, which costs tokens**, so pick a schedule to match how often the board changes.
`cribbit --no-refresh` stops the terminal from asking, and unticking **Look hooks, boards and notes
up again when they come due** on the Crib page stops the desktop app. To stop keeping the board in Notion, ask a
critter to keep it in the crib again: it keeps its cards, and agents change it here from then on.

### File a copy of a Notion page

Click a filing cabinet in Live mode, paste the page's link under **File a copy of a page kept
elsewhere, such as in Notion**, and press **Ask** with a critter's name. Its agent reads the page and
files it as a note, saying where it's kept and how often to copy it again. A copied note links back
to its page in the cabinet's card, and offers to ask a critter to copy it again.

The same works for anything an agent can read with a plugin: any service with a remote MCP server,
added on the Plugins page.

## Taking them away

Putting a board, cabinet or whiteboard away in Buy mode takes everything it kept with it: its
cards, notes or diagrams. Anything kept in Notion stays in Notion.
