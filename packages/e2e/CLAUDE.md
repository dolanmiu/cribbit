# packages/e2e

The web app's end-to-end suite. See `README.md` for running it and for what each fixture and
helper is for.

- `npx playwright test <spec>` starts the docker stack if it isn't up. The emulator image copies
  the built rules, and Hosting serves `packages/apps/web/dist-e2e` from the checkout that started
  it, so rerun `npm run stack:build` after changing either, or it tests stale code. Only the web
  app's `build:e2e` (part of `stack:build`) builds the app for the stack's emulators.
- The stack's ports (5280, 9280, 8280, 4280) are written in `docker-compose.yml`, the
  `Dockerfile`, `emulator-healthcheck`, `tests/emulator/constants.ts` and the web app's `.env.e2e`.
  Change them together.
- Typecheck with `npm run typecheck`; this workspace has no `test` script, so the root `npm test`
  never needs Docker.
- Several `playwright test` runs at once each need their own `--output` directory: Playwright
  empties it at the start of a run.
- PunkTown signs in with Google only. `signInWithGoogle` (fixtures) presses the Google button and
  picks the account in the Auth emulator's popup; `createTestUser` makes a Google account.
- Every test makes its own people (`testUser`, `teammate`), so nothing is shared between tests and
  nothing needs clearing. Don't share an account across tests.
- For a second person use `pageAs` (signed in) or `newPage` (signed out, for arriving by a link);
  either doubles the test's timeout.
- Browsers are kept off the internet by `guardEgress` (on `context`, and in `newPage`): the stack
  and `apis.google.com` (the popup can't open without it) go through, the popup's stylesheets and
  fonts get empty fakes, and anything else is aborted and noted as a `refused request` annotation.
  Stub with `page.route`, or allow a host with `test.use({ externalHosts })`.
- Read what the app wrote with `readDocument`, through `expect.poll`.
- Find things by role and name. The crib's name is the meadow's only `h1` (`cribName`); `ItemGroup`
  lists are `list`, not `group`; scope a form's fields to the form.
- Waits on a crib opening take `meadowTimeout`.
- The meadow needs WebGL, which Firefox on Linux only gets with a display, so CI runs the suite
  under `xvfb-run`. Without it the app still works (its `SceneBoundary` catches the canvas), so
  no spec should depend on the meadow being drawn.
- A failed test carries a `browser errors` attachment with every page's uncaught errors and
  `console.error`s (`recordBrowserErrors`, on `context` and in `newPage`). Read it first.
