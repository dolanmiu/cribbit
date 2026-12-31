---
sidebar_position: 6
title: Views
---

# Views

A piece of furniture can show what one of your [plugins](./cli.md#plugins) holds: your week on the
calendar, a Trello board on the kanban board, the family chat in the letterbox, this month's sales
on the whiteboard. That's a **view**.

A critter's agent builds a view once. After that PunkTown keeps it current by itself, with no agent
and no tokens spent.

## Asking for one

1. Add the plugin in **Options**, on the **Plugins** page, and
   [sign in to it](./cli.md#signing-in-to-plugins) on the computer that runs your critter, if it
   asks for that.
2. In Live mode, click a calendar, letterbox, filing cabinet, kanban board, whiteboard, bookshelf or
   workbench.
3. Under **Show a plugin here**, pick the plugin, say what it should show in your own words, such as
   "Everyone's week, by whose it is", and ask a critter.

It's a task like any other. The critter calls the plugin's tools to see what they answer, picks how
to show it, and tries it for real before it goes up.

## What a view can show

The agent doesn't write a page. It picks from PunkTown's own components and says which of the
service's fields go where, so every view looks like part of the app:

| Component  | Suits                                                       |
| ---------- | ----------------------------------------------------------- |
| Calendar   | Events, by week, month or as an agenda                      |
| Board      | Cards in columns, such as Trello's                          |
| Table      | Rows from a database, orders or invoices, to sort or search |
| Chat       | Messages, with older ones brought in as you scroll up       |
| Departures | Trains, buses or flights, with platforms and delays         |
| Weather    | Now, by the hour and by the day                             |
| Figures    | A few headline numbers, and how each has changed            |
| Chart      | Sales, spending or anything else counted over time          |
| List       | Whatever suits nothing else                                 |

A view can hold several, from more than one plugin.

## Keeping it current

The line under a view's title says when it was last read and when it will be next. Each view has its
own pace: a minute for trains, perhaps, and an hour for sales.

- **Refresh** reads it again now. No agent is involved.
- **Build again** asks the critter to build it again from what it was first asked to show.
- **Change what it shows** does the same with new words.
- **Take it down** removes it for everyone. Nothing changes in the service itself.

A view is read by the computer whose critter built it, since that's where the plugin is signed in
to. With that computer closed, the view stays as it was last read, and says so.

## When something goes wrong

If the service can't be reached, or needs signing in to again, the view keeps its last good reading,
says what's wrong and tries again every five minutes.

If the service has changed how it answers, the recipe no longer fits. Rather than showing you an
empty calendar, PunkTown says so, keeps the last good reading and asks the critter to mend it, once a
day at most. You can ask sooner with **Ask Pip to fix it**.

## Who sees it

Everyone in the crib sees everything a view shows, whoever's sign-in it's read with. Before you
show your inbox or your bank, think about who you've invited.

Reading a view only ever looks. PunkTown won't let one use a tool that could change anything: a tool
has to be marked as read-only by its plugin or, when the plugin doesn't say, be named like one that
only reads, such as `list_events`. So a database plugin whose one tool runs any SQL can't be used,
unless it's marked as read-only.

## How it works

A view is a recipe, kept as data in the crib's `views` collection: which tools to call, with what,
and a [JSONata](https://jsonata.org) expression for each component that turns the answers into what
it draws. There's no code in it, so a service that tried to slip something in could only ever put
words on a card. What was last read is kept beside it, in `viewReadings`, and everyone's app draws
from that. The agent's side is in [Crib tools](./crib-tools.md#views).
