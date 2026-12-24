---
sidebar_position: 11
title: Developing
---

# Developing

Cribbit is a TypeScript ESM monorepo, managed by npm workspaces and Turborepo. See
[Architecture](./architecture.md) for what each package is for.

## Prerequisites

- **Node.js 24.12 or newer**, and npm. CI and the deploys use Node 24 too.
- **Java 21**, for the Firebase emulators. `npm test` runs the Firestore rules' tests in the
  emulator, so it needs Java too. The Firebase CLI comes with the repository's dependencies, so
  there's nothing else to install for it.
- **Rust and the [Tauri prerequisites](https://tauri.app/start/prerequisites/)**, only for the
  desktop app. The root `npm run typecheck` and `npm test` also check the desktop app's Rust, so
  they need them.

## Install

```bash
git clone https://github.com/dolanmiu/cribbit.git
cd cribbit
npm install
```

`npm install` also turns on the repository's Git hook, which checks that each commit message
follows [Conventional Commits](https://www.conventionalcommits.org/), such as
`feat(web): add a new view`.

## Run a surface

| Surface   | Command                                      | Where                                 |
| --------- | -------------------------------------------- | ------------------------------------- |
| Web       | `npm run dev --workspace @cribbit/web`       | http://localhost:5173                 |
| CLI       | `npm run dev --workspace cribbit`            | The terminal you run it in            |
| Server    | `npm run serve --workspace @cribbit/server`  | No page: it runs the hosted cribs     |
| Docs      | `npm run dev --workspace @cribbit/docs`      | http://127.0.0.1:3000/cribbit/        |
| Desktop   | `npm run dev --workspace @cribbit/desktop`   | A window, serving the web app on 1420 |
| Extension | `npm run dev --workspace @cribbit/extension` | Rebuilt into `dist/` for Chrome       |

`npm run dev` at the root starts the web app, extension, CLI and docs together, leaving the desktop
app out.

The web app needs Firebase settings before it shows a crib. Without them it still runs, but it stops
at the sign-in page, which says signing in isn't set up on this build, because a crib only opens to
someone signed in. Copy `packages/apps/web/.env.example` to `packages/apps/web/.env.local` and fill
in the project's web settings. To keep off the real project, use them with the emulators (below).
The CLI and the server read the same file in development.

Open the web app at `localhost`, not `127.0.0.1`. Firebase only lets Google's sign-in back to the
hosts the project authorises, and `localhost` is one from the start; on `127.0.0.1` the sign-in
window closes as soon as it opens.

## Against the emulators

To work with a crib without touching the real project, run Firebase's Auth and Firestore emulators:

```bash
npm run emulators
```

This builds the Firestore rules and starts Auth on port 9099 and Firestore on 8080, with the
emulators' own page alongside. Then, in `packages/apps/web/.env.local`, set
`VITE_FIREBASE_EMULATORS=true`. Every surface then signs in and reads and writes against the
emulators instead. The six `VITE_FIREBASE_*` values must still be filled in, with the project's own.

1. **The web app.** Start it as usual and sign in with the emulator's own sign-in, which lets you
   make up an account. Your crib is made the first time you sign in, with the sample household in
   it. There's nothing to seed.
2. **The terminal.** Point it at the local web app to sign in, and keep its session apart from your
   real one:

   ```bash
   CRIBBIT_WEB_URL=http://localhost:5173 CRIBBIT_CONFIG_DIR=/tmp/cribbit-dev \
     npm run dev --workspace cribbit -- "say hello"
   ```

   npm runs it from the CLI's own folder, so its checkout is this repository, and the critter that
   moves in is the repository's. The terminal hosts the crib's tools itself, so they work in
   development too. To run a critter for another checkout, use a build (below).

3. **The desktop app.** `npm run dev --workspace @cribbit/desktop` reads the same `.env.local`.
   **Continue with Google** opens your browser at the desktop's own dev server, on port 1420, and
   the emulator's sign-in comes up there. A build of the desktop app sends people to the public web
   app instead, or to `VITE_CRIBBIT_WEB_URL` if that's set when it's built.

4. **The server.** `VITE_FIREBASE_EMULATORS=true npm run serve --workspace @cribbit/server` runs
   the hosted cribs against the emulators. To let your made-up account host a crib, give it the
   `hosted` claim:

   ```bash
   VITE_FIREBASE_EMULATORS=true npm run grant-hosting --workspace @cribbit/server -- you@example.com
   ```

5. **The extension.** Build it against the local web app, which it signs in through:

   ```bash
   VITE_CRIBBIT_WEB_URL=http://localhost:5173 npm run build --workspace @cribbit/extension
   ```

   Then turn on **Developer mode** at `chrome://extensions`, choose **Load unpacked**, and pick
   `packages/apps/extension/dist`. A build without `VITE_CRIBBIT_WEB_URL` signs in through the
   public web app, and only takes a sign-in from there.

The emulators keep nothing once they stop.

## Running your own build of the terminal

The `cribbit` on npm is an early build, from before critters ran agents, so until the next release,
run the terminal from the repository to use what these docs describe. Build it, then run it from
inside the checkout you want a critter for:

```bash
npm run build --workspace cribbit
cd ~/code/my-project
node ~/git/cribbit/packages/apps/cli/dist/Cli.js "tidy up the README"
```

Or run `npm link` once in `packages/apps/cli`, and `cribbit` runs your build from anywhere.

A build has its Firebase settings written in when it's built, from the environment or the web
app's `.env.local`, `VITE_FIREBASE_EMULATORS` included. So a build made with the flag on keeps
talking to the emulators: build it again with the flag off before using it against the real
project. Turbo knows the build depends on those settings, so a root `npm run build` passes them
through too, and builds again whenever they change rather than handing back a cached build made
with others.

## Check your work

```bash
npm run lint        # ESLint, then oxfmt's format check
npm run typecheck
npm test            # Vitest, and the rules' tests in the Firestore emulator
npm run spellcheck  # cspell, in British English
npm run build
```

`npm run format` formats everything with oxfmt. `npm run test:coverage` runs the tests with
coverage, which must stay at 100% of branches, functions, lines and statements, and
`npm run test:ui` opens Vitest's UI.

Run one workspace's tests with `npm test --workspace <name>`, or one file with
`npx vitest run --config vitest.config.ts <path>` from the root.

## End-to-end tests

Two suites drive Cribbit as people use it, against the Firebase emulators. Neither runs in
`npm test`.

- **The web app**, in `packages/e2e`: [Playwright](https://playwright.dev/) drives Chromium and
  Firefox through signing in with Google, sharing a crib by invite link, and signing the terminal
  in, against a Docker stack in which the emulators' Hosting serves an e2e build of the web app.
  It needs Docker:

  ```bash
  cd packages/e2e
  npx playwright install chromium firefox  # once
  npm run stack:build                      # the rules, the app's e2e build and the image
  npm run test:unix                        # starts the stack if it isn't up
  ```

  The stack listens on ports of its own (the app on 5280), so it runs beside `npm run emulators`.
  See `packages/e2e/README.md` for keeping it up between runs and for writing tests.

- **The terminal**, in `packages/apps/cli/e2e`: the built terminal, with a scripted agent, in a
  real git checkout. `npm run test:e2e --workspace cribbit` runs it.

## Conventions

The repository's `CLAUDE.md` files hold its conventions, for people and agents alike. In short:

- Every function is an arrow assigned to a `const`; ESLint rejects the `function` keyword.
- Files stay small: about 300 lines, and ESLint rejects any over 400.
- Code moves into `packages/core` only when two surfaces really share it, and a dependency two
  workspaces use is declared once, at the root.
- UI is tested with React Testing Library, through what a person sees and does.
- Public APIs have TSDoc that says why they exist.

## Firestore rules

The rules are written in TypeScript, in `packages/firestore-rules/src/rules`, with one module per
collection. Each document's shape is checked by rules generated from its schema in
`@cribbit/models`, so the rules and the types can't drift apart. `npm run build --workspace
@cribbit/firestore-rules` renders them into `dist/firestore.rules`, which isn't committed.

Their tests run against the Firestore emulator with `@firebase/rules-unit-testing`, each file in a
project of its own, on port 8181 so they don't clash with `npm run emulators`:

```bash
npm test --workspace @cribbit/firestore-rules
```

## Deploying

Merging to `master` deploys, through GitHub Actions:

| Workflow            | When                                       | What it does                                                                                                                     |
| ------------------- | ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| `ci.yml`            | Every pull request, and pushes to `master` | Lint, typecheck, tests, the terminal's end-to-end test, build and spellcheck                                                     |
| `e2e.yml`           | Every pull request, and pushes to `master` | The web app's end-to-end tests, in Chromium and Firefox, sharded; their report is kept as an artifact                            |
| `deploy-web.yml`    | Pushes to `master`                         | Builds the web app and rules, and deploys hosting, rules and indexes to Firebase                                                 |
| `docs.yml`          | Pushes to `master`                         | Builds this site and publishes it to GitHub Pages                                                                                |
| `deploy-server.yml` | Changes to the server or what it uses      | Builds the server's image; deploys it only once turned on (see [Running a crib](./running-a-crib.md#running-it-on-google-cloud)) |
| `npm-publish.yml`   | A GitHub release is published              | Tests the CLI and publishes it to npm, if the release's tag matches its version                                                  |

The deploys sign in to Google Cloud through Workload Identity Federation, as the `github-deploy`
service account, so the repository keeps no keys. The web app's Firebase settings are repository
variables, since they're public in any web app anyway.
