# Cribbit

[![CI](https://github.com/dolanmiu/cribbit/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/dolanmiu/cribbit/actions/workflows/ci.yml)

**Your agents, at home.**

Cribbit is an AI LLM orchestration tool that turns agent activity into a living, 3D space. Instead of staring at a wall of terminals, logs, and status panels, you can watch your agents move around a personalised room, work in the background, and make progress visible at a glance.

It is also a game: earn or buy furniture, decorate your space, and create a place that feels distinctly yours.

## A calmer way to orchestrate AI

Most AI coding tools optimise for raw speed and maximum throughput. Cribbit starts from a different belief: in agent-assisted work, the human is often the real bottleneck.

Context switching, cognitive overload, poor organisation, and an inability to understand what is happening across many agents can make a faster tool feel more chaotic. In software development, code review is especially easy to neglect and difficult to do well.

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
core; the Tauri desktop app packages the web build, and the Ink CLI shares the
core domain types.

## Local setup

Use Node.js 22.13 or newer and npm:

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

The web app starts without Firebase credentials for local UI work. Copy
`packages/apps/web/.env.example` to `packages/apps/web/.env.local` and fill in
the Firebase values to connect it to a Firebase project. Deploy the production
build with `firebase deploy --only hosting` after selecting a Firebase project.

Run the other surfaces with `npm run dev --workspace @cribbit/extension`,
`npm run dev --workspace @cribbit/cli`, or
`npm run tauri:dev --workspace @cribbit/desktop` (requires the Tauri Rust
prerequisites).

See the root [CLAUDE.md](./CLAUDE.md) for workspace conventions and each
package's nested `CLAUDE.md` for its local guidance.

## Nearby and competing concepts

Cribbit sits alongside a growing category of tools for running and monitoring AI coding agents, including:

- T3 Code
- First Mate
- Claude Code Desktop

This is not an exhaustive comparison. The category is evolving quickly, and Cribbit's main distinction is intended to be its 3D, gamified, human-centred approach rather than a pursuit of maximum agent throughput.
