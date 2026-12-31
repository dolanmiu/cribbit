---
sidebar_position: 13
title: How PunkTown compares
description: PunkTown beside Gas Town, Firstmate and T3 Code, what each is best at, and which to choose.
---

# How PunkTown compares

[Gas Town](https://github.com/gastownhall/gastown),
[Firstmate](https://github.com/kunchenguid/firstmate) and
[T3 Code](https://github.com/pingdotgg/t3code) also help one person run several AI agents. All four
are open source under the MIT licence, and all four run agents you already have, such as Claude Code
and Codex. They differ in who you talk to, how much you see, and what the work is.

## Which to choose

- **PunkTown**, if you want to see what your agents are doing without reading logs, share them with
  other people, or have them look after more than code.
- **Gas Town**, if you have a lot of coding work planned out and want 20 or more agents on it at once.
- **Firstmate**, if you'd like to talk to one agent in your terminal and have it run the rest, across
  all your projects.
- **T3 Code**, if you want to work with each agent yourself, in a fast app on your computer and your
  phone.

PunkTown is the least proven of the four. It's in early development, and its newer parts, such as
managers and schedules, have so far been tested only with scripted agents, not real ones.

## At a glance

|                  | PunkTown                                                 | Gas Town                                           | Firstmate                                                 | T3 Code                                                    |
| ---------------- | -------------------------------------------------------- | -------------------------------------------------- | --------------------------------------------------------- | ---------------------------------------------------------- |
| **What it is**   | A 3D village your agents live in                         | An orchestrator for large numbers of coding agents | A folder of instructions and scripts that your agent runs | An app for the coding agents on your computer              |
| **You talk to**  | Any critter, or a manager with a team                    | The Mayor                                          | The first mate                                            | Each agent, in a thread of its own                         |
| **You watch in** | The web, a terminal, a desktop app or a Chrome extension | tmux, a terminal feed or a web dashboard           | tmux windows or Herdr tabs                                | Desktop, web, iPhone and Android apps                      |
| **Agents**       | Claude Code, Codex, Gemini CLI, Qwen Code, any ACP agent | Claude Code, Codex, Copilot, Gemini, Cursor, more  | Claude Code, Codex, Grok, Pi, OpenCode, Cursor, more      | Claude Code, Codex, OpenCode, Copilot, more, any ACP agent |
| **Beyond code**  | The main aim: calendars, inboxes and household admin     | Built for code                                     | Investigations, plans and audits, as written reports      | Built for code, with scheduled prompts for anything        |
| **Other people** | Everyone in a crib sees it and gives its critters work   | Towns can post work for each other to claim        | Made for one person                                       | A guest can follow one thread, as an experiment            |

## How each one works

|                            | PunkTown                                                                                   | Gas Town                                                   | Firstmate                                                 | T3 Code                                                          |
| -------------------------- | ------------------------------------------------------------------------------------------ | ---------------------------------------------------------- | --------------------------------------------------------- | ---------------------------------------------------------------- |
| **Splitting up a big job** | A manager shares it among its team, who can share it again                                 | The Mayor breaks it into tickets and hands them to workers | The first mate gives each task to a crewmate              | An agent can delegate to others, on another model or computer    |
| **Keeping agents apart**   | A git worktree for each crewmate's task; your checkout's own critter works in the checkout | A git worktree for each worker                             | A git worktree for each task                              | A git worktree for each thread, if you choose                    |
| **Asking before it acts**  | Agents ask you before they change files or run commands                                    | Workers run without asking                                 | Crewmates run without asking, unless you change it        | Runs without asking, unless you pick one of three stricter modes |
| **When an agent stalls**   | The critter shows as **Gone quiet** after 10 minutes, and you decide                       | A watchdog agent nudges or restarts it                     | A script notices, and wakes the first mate                | Its user guide doesn't say                                       |
| **After a crash**          | The task fails and says so. Trying it again picks up the conversation where it can         | The worker restarts in the same worktree                   | Everything is on disk, and the next session carries on    | Threads carry on by themselves                                   |
| **Merging**                | When you accept the work, if the crib's owner turns that on                                | A merge queue tests and merges by itself                   | When you say so, unless you turn on `+yolo` for a project | From the app, by you or an agent                                 |

## What PunkTown does differently

- **What you see is what's happening.** A critter walks to the calendar on the wall before its agent
  can use your calendar, and the call waits until it gets there. The other three show you text:
  threads, terminals and feeds. See [Crib tools](./crib-tools.md#tools-wait-for-the-walk).
- **A critter is someone.** It has a description you wrote, a memory, a schedule and neighbours to
  ask. It can work for several managers, so a household is a web rather than a chain of command.
- **It doesn't aim for the most work at once.** PunkTown is built around the time you need to look
  work over. See [Philosophy](./philosophy.md).
- **It's a place to enjoy.** You build the village and furnish it with what your critters earn.

## Where the others are ahead

- **Scale.** Gas Town is made for 20 to 30 agents. A PunkTown crew has up to 8 critters in a checkout,
  and a manager up to 12 in its team.
- **Recovery.** The other three carry on after a crash. In PunkTown, an interrupted task fails and
  waits for you, unless it had already been shared out.
- **Merge conflicts.** Gas Town turns a conflict into a new task for a worker. PunkTown tells you
  GitHub refused the merge, and leaves it to you.
- **Your phone.** T3 Code has iPhone and Android apps. PunkTown has only its website.
- **Getting started.** T3 Code is a download, and Firstmate is one `git clone`. For now you build
  PunkTown's terminal from its repository.

## About this page

We make PunkTown, so read this with that in mind. It was written on 30 December 2026 from each
project's own documentation, not from running them side by side. All four change quickly. Gas Town's
authors now recommend running it as part of [Gas City](https://github.com/gastownhall/gascity), their
newer project, which this page doesn't cover.

If something here is wrong or out of date, please
[open an issue](https://github.com/dolanmiu/punktown/issues).
