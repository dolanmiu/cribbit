<p align="center">
  <img src="./packages/docs/static/img/logo.svg" width="128" height="128" alt="Cribbit logo">
</p>

<h1 align="center">Cribbit</h1>

<p align="center">
  <strong>Your agents, at home.</strong>
</p>

<p align="center">
  <a href="https://dolanmiu.github.io/cribbit/">Documentation</a> ·
  <a href="https://dolanmiu.github.io/cribbit/docs/getting-started">Getting started</a> ·
  <a href="https://www.npmjs.com/package/cribbit">npm</a>
</p>

---

[![CI][ci-image]][ci-url]
[![Docs][docs-image]][docs-url]
[![NPM version][npm-image]][npm-url]
[![Downloads per month][downloads-image]][downloads-url]
[![License: MIT][license-image]][license-url]
[![PRs Welcome][pr-image]][pr-url]

Cribbit is an AI LLM orchestration tool that turns agent activity into a living, 3D space. Instead of staring at a wall of terminals, logs, and status panels, you can watch your agents move around a personalised room, work in the background, and make progress visible at a glance.

It is also a game: earn or buy furniture, decorate your space, and create a place that feels distinctly yours.

## An AI village

Each critter is an agent. You say who it is and what it looks after, give it tools, and it gets on with it: your calendar and inbox, the household's admin, the chores you'd rather automate, and code too.

Its body is how it acts. When its agent uses your calendar, the critter walks to the calendar on the wall first, and the call waits until it gets there. What you see in the village is what your agents are really doing.

## A calmer way to orchestrate AI

Most AI tools optimise for raw speed and maximum throughput. Cribbit starts from a different belief: in agent-assisted work, the human is often the real bottleneck.

Context switching, cognitive overload, poor organisation, and an inability to understand what is happening across many agents can make a faster tool feel more chaotic. Looking over what agents did is especially easy to neglect and difficult to do well.

Cribbit is designed to make parallel work more legible, less stressful, and easier to return to. It creates a shared visual context for what each agent is doing, where it is blocked, and what needs your attention.

This does not mean agents should be slow. It means the interface can be.

## The idea

- **A 3D view of your agents** - See agents navigate and work in a personalised environment.
- **At-a-glance orchestration** - Understand agent status without jumping between disconnected views.
- **A human-friendly workflow** - Leave space for review, reflection, and deciding what matters.
- **Gamified progress** - Furniture, decoration, and collectibles reward the time you spend shaping your workspace.
- **A place that is yours** - Personalise your room, arrange it, and build a virtual space around the way you work.

## Philosophy

Cribbit makes room for a less hectic kind of productivity.

It is okay to slow down. It is okay to relax and have fun. It is okay not to make productivity the highest goal in every moment.

The purpose is not to turn work into a constant race. It is to help people stay connected to their agents, maintain context, and enjoy the process.

## How it could feel

An agent starts a task and walks over to its desk. Another finishes a review and moves toward you with a result. A blocked agent pauses visibly instead of disappearing into an unread terminal. Your room grows as you organise work, complete tasks, collect furniture, and make your space feel like home.

The interface aims to communicate what is happening while preserving a sense of calm.

## Project status

The repository is a TypeScript ESM npm monorepo. Deployable apps live in
`packages/apps/*`, while shared libraries such as `packages/core` live directly
under `packages/*`. The web and extension surfaces share the React and Three.js
core; the Tauri desktop app packages the web build, and the Ink CLI runs a crib
with the same `@cribbit/crib` the web app does. The Docusaurus documentation site lives in `packages/docs`.

## Try the CLI

Run it in a checkout to sign the terminal in through your browser, move a
critter in for that checkout, and give it a task:

```bash
npx cribbit "fix the flaky clock test"
```

The critter's agent does the task in the checkout, asking you before it acts.
Any agent that speaks the [Agent Client Protocol](https://agentclientprotocol.com)
works: Claude Code, Codex, Gemini CLI, or Qwen Code for DeepSeek and other
OpenAI-compatible providers. See the [CLI docs](https://dolanmiu.github.io/cribbit/docs/cli).

## Local setup

Use Node.js 24.12 or newer and npm, and Java 21 for the Firebase emulators the
rules' tests run in:

```bash
npm install
npm run dev --workspace @cribbit/web
npm run lint
npm run format
npm test
npm run test:coverage
npm run test:ui
```

`npm install` configures the repository's Git hooks. Commit messages must use
the Conventional Commits header format, for example `feat(web): add a new view`.

The web app needs Firebase settings before it shows a crib. Without them it
stops at the sign-in page, saying signing in isn't set up, since a crib only
opens to someone signed in. Copy `packages/apps/web/.env.example` to
`packages/apps/web/.env.local` and fill in the Firebase values to connect it to
a Firebase project, or to the local emulators. Every push to `master`
deploys the web app to Firebase Hosting through
`.github/workflows/deploy-web.yml`, which reads the same `VITE_FIREBASE_*`
values from the repository's Actions variables and signs in to Google through
Workload Identity Federation rather than a stored key.

Run the other surfaces with `npm run dev --workspace @cribbit/extension`,
`npm run dev --workspace cribbit`, or
`npm run dev --workspace @cribbit/desktop` (requires the Tauri Rust
prerequisites). Preview the documentation site with
`npm run dev --workspace @cribbit/docs`. See
[Developing](https://dolanmiu.github.io/cribbit/docs/developing) for running
everything against the Firebase emulators.

See the root [CLAUDE.md](./CLAUDE.md) for workspace conventions and each
package's nested `CLAUDE.md` for its local guidance.

## Nearby and competing concepts

Cribbit sits alongside a growing category of tools for running and monitoring AI coding agents, including:

- T3 Code
- First Mate
- Claude Code Desktop

This is not an exhaustive comparison. The category is evolving quickly, and Cribbit's main distinction is intended to be its 3D, gamified, human-centred approach rather than a pursuit of maximum agent throughput.

## License

[MIT](./LICENSE)

[ci-image]: https://github.com/dolanmiu/cribbit/actions/workflows/ci.yml/badge.svg?branch=master
[ci-url]: https://github.com/dolanmiu/cribbit/actions/workflows/ci.yml
[docs-image]: https://github.com/dolanmiu/cribbit/actions/workflows/docs.yml/badge.svg?branch=master
[docs-url]: https://dolanmiu.github.io/cribbit/
[npm-image]: https://img.shields.io/npm/v/cribbit.svg
[npm-url]: https://www.npmjs.com/package/cribbit
[downloads-image]: https://img.shields.io/npm/dm/cribbit.svg
[downloads-url]: https://npmjs.org/package/cribbit
[license-image]: https://img.shields.io/badge/License-MIT-yellow.svg
[license-url]: ./LICENSE
[pr-image]: https://img.shields.io/badge/PRs-welcome-brightgreen.svg
[pr-url]: https://github.com/dolanmiu/cribbit/pulls
