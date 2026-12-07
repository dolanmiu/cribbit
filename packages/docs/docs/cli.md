---
sidebar_position: 3
title: CLI
---

# CLI

The Cribbit CLI is the terminal version of Cribbit, built with [Ink](https://github.com/vadimdemedes/ink).
It is published to npm as [`cribbit`](https://www.npmjs.com/package/cribbit).

## Run it

You don't need to install it. Run it with `npx` in the checkout you want a critter for:

```bash
cd ~/code/my-project
npx cribbit
```

Or install it globally:

```bash
npm install --global cribbit
cribbit
```

The CLI needs Node.js 24.12 or newer.

## What it does

1. **Signs in through your browser.** The first time, it opens Cribbit's sign-in page. Press
   **Connect with Google** there and the terminal is signed in as you. It stays signed in, so you
   do this once per computer.
2. **Opens your crib.** It's the same crib as the web app. If you don't have one yet, open
   [Cribbit](https://cribbit-app.web.app) once to make it.
3. **Moves a critter in for the checkout.** The first time you run it in a checkout, a critter named
   after the folder moves into the meadow. Running it anywhere inside that checkout finds the same
   critter.
4. **Runs the critter.** While the terminal is open, it runs the checkout's critter, and the
   terminal shows its needs as they change. Everyone in the crib sees it in the meadow, and the
   Crib page says it is in your terminal. Only this terminal can run it, since its agent will work
   in this checkout. Press Ctrl+C to leave, and the critter waits for you to come back.

See [Running a crib](./running-a-crib.md) for how runners share a crib, and how the terminal signs
in.

:::note

The critter has no agent behind it yet. The terminal will run real tasks in the checkout next.

:::

## Commands

| Command            | What it does                                             |
| ------------------ | -------------------------------------------------------- |
| `cribbit`          | Connects this checkout to your crib and runs its critter |
| `cribbit sign-out` | Signs this computer's terminal out of Cribbit            |

## Settings

The CLI keeps its session and this computer's id in `~/.config/cribbit` (or `%APPDATA%\cribbit`
on Windows). Both files are readable only by you. For development, two environment variables
change where it looks:

| Variable             | Default                       |
| -------------------- | ----------------------------- |
| `CRIBBIT_CONFIG_DIR` | `~/.config/cribbit`           |
| `CRIBBIT_WEB_URL`    | `https://cribbit-app.web.app` |

## Releases

Every [GitHub release](https://github.com/dolanmiu/cribbit/releases) publishes the CLI to npm, with
provenance, through npm trusted publishing.
