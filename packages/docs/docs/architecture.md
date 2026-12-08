---
sidebar_position: 4
title: Architecture
---

# Architecture

Cribbit has several surfaces that share one core. Browser-facing apps share their React UI and
Three.js scene, so the experience stays the same wherever you open it.

```text
packages/
├── apps/
│   ├── web/          Firebase Hosting site, also embedded by the desktop app
│   ├── desktop/      Thin Tauri shell around the web build
│   ├── extension/    Manifest V3 Chrome extension popup
│   ├── cli/          Ink terminal app, published to npm as `cribbit`
│   └── server/       Node process that runs the hosted cribs
├── core/             Shared React components, the R3F scene and domain types
├── crib/             How a crib runs, shared by every computer that runs one
├── models/           The shape of every Firestore document
├── firestore-rules/  The Firestore rules, written in typed TypeScript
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
- **The crib is shared.** Cribs live in Firestore, and the computers of everyone in one share the
  work of running it. See [Running a crib](./running-a-crib.md).

## Stack

| Concern  | Choice                          |
| -------- | ------------------------------- |
| Language | TypeScript, strict, ESM         |
| UI       | React 19                        |
| 3D       | Three.js with React Three Fiber |
| Desktop  | Tauri 2                         |
| Terminal | Ink                             |
| Hosting  | Firebase Hosting                |
| Build    | Vite, Turborepo                 |
| Testing  | Vitest, React Testing Library   |
