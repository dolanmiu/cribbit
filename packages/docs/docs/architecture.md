---
sidebar_position: 10
title: Architecture
---

# Architecture

PunkTown has several surfaces that share one core. Browser-facing apps share their React UI and the
meadow's theme, so the experience stays the same wherever you open it.

```text
packages/
├── apps/
│   ├── web/          Firebase Hosting site, also embedded by the desktop app
│   ├── desktop/      Tauri shell around the web build, running checkouts' agents
│   ├── extension/    Manifest V3 Chrome extension: your town from the toolbar
│   ├── cli/          Ink terminal app, for npm as `punktown`
│   └── server/       Node process that runs the hosted towns
├── core/             Shared React components, the meadow's theme and domain types
├── crib/             How a town runs, shared by every computer that runs one
├── models/           The shape of every Firestore document
├── firestore-rules/  The Firestore rules, written in typed TypeScript
├── e2e/              The web app's end-to-end tests, in real browsers against the emulators
├── docs/             This documentation site
└── tooling/          Shared lint, format and Vite configuration
```

## Principles

- **Share only what is shared.** Code moves into `packages/core` only when at least two surfaces
  really use it.
- **Keep the CLI portable.** The domain types in `packages/core` stay free of browser APIs so the
  terminal app can use them.
- **One version per dependency.** A dependency that two or more workspaces use is declared once,
  at the repository root.
- **The town is shared.** Towns live in Firestore, and the computers of everyone in one share the
  work of running it. See [Running a town](./running-a-town.md).

## Stack

| Concern  | Choice                          |
| -------- | ------------------------------- |
| Language | TypeScript, strict, ESM         |
| UI       | React 19                        |
| 3D       | Three.js with React Three Fiber |
| Desktop  | Tauri 2                         |
| Terminal | Ink                             |
| Data     | Cloud Firestore, Firebase Auth  |
| Hosting  | Firebase Hosting, Cloud Run     |
| Agents   | Agent Client Protocol (ACP)     |
| Tools    | Model Context Protocol (MCP)    |
| Diagrams | Mermaid                         |
| Build    | Vite, Turborepo                 |
| Testing  | Vitest, React Testing Library   |

## How the pieces talk

There is no API server between the surfaces and the data. Every surface reads and writes
Firestore directly, as whoever is signed in, and the [Firestore rules](./developing.md#firestore-rules)
are what keep each write honest: who may write it, what shape it has, and that only a critter's
runner changes what the critter is doing. Even PunkTown's own server signs in as a user and goes
through the same rules.

```text
web app  ──┐
terminal ──┼── Firestore, guarded by the rules
server   ──┘

terminal ── agent, over ACP ── bridge ── tools, in the terminal ──┬── the town's own ── Firestore
                                                                  └── plugins, remote MCP servers
```

The terminal starts each task's agent over the [Agent Client Protocol](https://agentclientprotocol.com),
and hosts the [town's tools](./town-tools.md) itself, passing the plugins' on beside them, so every
tool can wait for its critter to walk to where it's used. The agent reaches them through a small
bridge it starts over stdio, which connects back to the terminal on `127.0.0.1`. Those tools act as
whoever the terminal is signed in as, so the agent needs no credentials of its own. The desktop app
does the same for its checkouts, with the tools in its window.

## Data

The code and the database call a town a **crib**, its name before PunkTown had towns.

Everything about a town lives under `cribs/{cribId}` in Firestore, one collection per kind of
thing, each a direct child of the town. `@punktown/models` holds every document's shape as a schema,
and the rules are generated from those schemas.

| Collection               | What each document is                                                              |
| ------------------------ | ---------------------------------------------------------------------------------- |
| `users/{uid}`            | Someone who has signed in. Only they read or write it                              |
| `invites/{code}`         | An open invitation into a town, under an unguessable code                          |
| `servers/{id}`           | One of PunkTown's servers while it runs, which they share the hosted towns out by  |
| `cribs/{cribId}`         | A household: its name, owner, whether it's hosted, its clock and owner's time zone |
| `members/{uid}`          | One person's place in the town, as its `owner` or a `player`                       |
| `plans/main`             | Everything built, in one document, so each gesture is one transaction              |
| `critters/{id}`          | An agent in the meadow: needs, status, home, question, and the tool it's using     |
| `briefs/{critterId}`     | Who a critter is, as its agent's system prompt, and where it works                 |
| `schedules/{critterId}`  | When a critter works and what at, and what someone last asked it to be             |
| `freeWills/{critterId}`  | What a critter chose to do with its own time, and how many calls a day it may make |
| `memories/{critterId}`   | What a critter remembers between tasks, as its agent wrote it                      |
| `tasks/{id}`             | One piece of work in a critter's queue, or a part of a manager's, and its report   |
| `furniture/{id}`         | One placed piece of furniture, paid for in the same write                          |
| `purses/main`            | The town's acorns, and what last changed them, which the rules check them against  |
| `tallies/main`           | Tasks done and work looked over, which turn up treasures, checked as the purse is  |
| `hooks/{id}`             | What one of a piece's hooks shows, as an agent wired it up                         |
| `keepsakes/{id}`         | Something lasting an agent made during a task. Written once                        |
| `boards/{pieceId}`       | How a kanban board is laid out, under the board's own id                           |
| `cards/{id}`             | One card on a kanban board                                                         |
| `sheets/{id}`            | A filing cabinet's note or a whiteboard's diagram                                  |
| `plugins/{id}`           | A remote MCP server added to the town: its address and piece, never a secret       |
| `views/{pieceId}`        | How a piece shows what a plugin holds: a recipe an agent wrote, never code         |
| `viewReadings/{pieceId}` | What a view last read, or why it couldn't, written by its critter's runner         |
| `viewAsks/{id}`          | Someone asking for a view to be read now, or an older page of a chat, answered     |
| `chats/{id}`             | Two critters' agents chatting on the bench, one document per pair                  |
| `consults/{id}`          | What a critter last asked another, and the answer, one document per critter asking |
| `hires/{id}`             | One critter working for another, or the offer of it, and what each said to it      |
| `runners/{id}`           | One copy of PunkTown running the town, alive while it beats                        |
| `leases/{critterId}`     | Which runner runs a critter                                                        |

The rows from `members` down are under `cribs/{cribId}/`. Two custom claims widen what the rules
allow: `hosted`, which lets a town's owner have it hosted (billing will set it), and `server`, which
only PunkTown's own server account carries.

Some things never go into Firestore: the terminal's session, and each computer's sign-ins to
plugins, stay in files on that computer that only their owner can read. The folders of the
checkouts the desktop app runs stay in the app, on that computer; the town only knows their
critters' homes.
