---
sidebar_position: 3
title: CLI
---

# CLI

The Cribbit CLI is the terminal version of Cribbit, built with [Ink](https://github.com/vadimdemedes/ink).
It is published to npm as [`cribbit`](https://www.npmjs.com/package/cribbit).

## Run it

You don't need to install it. Run it with `npx`:

```bash
npx cribbit "tidy up the README"
```

Or install it globally:

```bash
npm install --global cribbit
cribbit "tidy up the README"
```

The CLI needs Node.js 22 or newer.

:::note

The CLI is an early scaffold. For now it echoes the task you give it. Agent orchestration will
come to the terminal as Cribbit grows.

:::

## Releases

Every [GitHub release](https://github.com/dolanmiu/cribbit/releases) publishes the CLI to npm, with
provenance, through npm trusted publishing.
