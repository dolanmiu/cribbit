# Ink CLI

The CLI is a Node.js ESM executable rendered with Ink. It is one of a crib's
runners: it signs in, moves a critter in for the checkout it runs in, and runs
that critter with `@cribbit/crib`, as a browser tab runs the household. Keep
terminal-specific input/output here and share only platform-neutral code
(`@cribbit/crib`, `@cribbit/models`). Do not import browser components or
Three.js into the CLI.

## Layout

- `Cli.tsx` is the entry point: it reads the command, wires real services
  together, and redraws `TerminalScreen` with each step until the person
  leaves. Ctrl+C stops the runner, so its critter is handed back at once.
- `terminalSession.ts` runs the terminal from start to finish as a list of
  `TerminalStep`s: sign in, find the crib, move in, run. Everything it reaches
  outside itself comes in as `TerminalServices`, so tests use fakes.
- `account/` signs the terminal in. `startBrowserSignIn` listens on
  `127.0.0.1` for the web app's `/connect` page to post back Google's ID token,
  and `TerminalAccounts` signs in to Firebase with it. `fileSession` is the
  Firebase Auth persistence that keeps the session in a 0600 file.
- `home/checkout.ts` works out the checkout's critter: its home (a hash of
  this computer's id and the checkout's top folder), name and species.
- `crib/` is the terminal as a runner: `moveIn` writes the checkout's critter
  once, and `runInTerminal` carries out `runnerDuties` for a `cli` runner
  offering only the checkout's home.
- `ui/` is the Ink screen, a pure function of the current step.

## Firebase

The CLI talks to the same Firebase project as the web app. `vite build` writes
the `VITE_FIREBASE_*` values in, from the environment or the web app's
`.env.local`, so the published package reads nothing at run time; the publish
workflow passes them from the repository's variables. `npm run dev` reads the
web app's `.env.local` too. To try it against the emulators, run
`npm run emulators`, the web app with `VITE_FIREBASE_EMULATORS=true`, and the
CLI with `VITE_FIREBASE_EMULATORS=true CRIBBIT_WEB_URL=<web app URL>` and a
scratch `CRIBBIT_CONFIG_DIR`.

## Testing

Test the Ink screen with `ink-testing-library`, and the session against the
fake Firestore from `@cribbit/crib/testing/fakeFirestore`. CLI tests run in the
`node` environment (`// @vitest-environment node`), since they use real
sockets and files.

## Publishing

The package is published to npm as `cribbit`, so its workspace name is
`cribbit` rather than `@cribbit/cli`. Because it is published, it declares its
own runtime dependencies even when the root also declares them, and bundles the
workspace packages it imports. Publishing a GitHub release runs
`.github/workflows/npm-publish.yml`; bump `version` here to match the release
tag first.
