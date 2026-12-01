---
sidebar_position: 2
title: Getting started
---

# Getting started

Cribbit is a TypeScript monorepo, managed by npm workspaces and Turborepo.

## Prerequisites

- Node.js 22.13 or newer, and npm
- The [Tauri prerequisites](https://tauri.app/start/prerequisites/), only if you are working on the
  desktop app

## Install

```bash
git clone https://github.com/dolanmiu/cribbit.git
cd cribbit
npm install
```

`npm install` also sets up the repository's Git hooks. Commit messages must follow
[Conventional Commits](https://www.conventionalcommits.org/), for example
`feat(web): add a new view`.

## Run a surface

| Surface   | Command                                          |
| --------- | ------------------------------------------------ |
| Web       | `npm run dev --workspace @cribbit/web`           |
| Extension | `npm run dev --workspace @cribbit/extension`     |
| CLI       | `npm run dev --workspace cribbit`                |
| Desktop   | `npm run tauri:dev --workspace @cribbit/desktop` |
| Docs      | `npm run dev --workspace @cribbit/docs`          |

The web app runs without Firebase credentials for local UI work. To connect it to Firebase, copy
`packages/apps/web/.env.example` to `packages/apps/web/.env.local` and fill in the values.

## Check your work

```bash
npm run lint
npm run typecheck
npm test
npm run build
```
