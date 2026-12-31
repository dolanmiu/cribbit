# E2E tests

End-to-end tests for the web app, written with [Playwright](https://playwright.dev/) and run in
Chromium and Firefox against a Docker stack that stands in for production: the Firebase emulators
for Auth and Firestore, with the Hosting emulator serving the web app's e2e build as production's
Hosting serves the real one.

## Running the suite

You need Docker and the repository's dependencies installed, and Playwright's browsers once:

```sh
npx playwright install chromium firefox
npm run stack:build   # build the rules, the web app's e2e build and the emulator image
npm run test:unix     # run the suite, starting the stack first if it isn't already up
```

Build the stack again after changing anything it runs. The Firestore rules are copied into the
emulator image, so a stale build tests stale rules. The web app's e2e build is mounted rather than
copied, so `npm run build:e2e --workspace @punktown/web` is enough after a change to the app alone.

Starting the stack takes a few seconds once its image is built, but for repeated runs start it once
and leave it up. The suite reuses a stack it finds running:

```sh
npm run stack:start   # in one terminal
npm run test:unix     # in another, as often as needed
npm run stack:stop    # when done
```

The other scripts are `test:ui` for Playwright's UI mode, `test:debug` to step through a test,
`test:report` to open the last report, and `test:ci`, which is what CI runs.

Every test runs once in each browser, as a Playwright project named after it. Pass
`--project=chromium` or `--project=firefox` to run one browser only.

The meadow is drawn with WebGL. Without it the app still works but draws no meadow, which the suite
doesn't look at, though a browser's errors are attached to any test that fails. On Linux, Firefox
only creates a WebGL context with a display to draw through, even headless, so run the suite under
`xvfb-run -a` there, as CI does. macOS and Chromium need nothing.

The emulators keep their state in memory, so restarting the stack empties them. The stack publishes
every port on the IPv4 loopback only, on ports of PunkTown's own (the app on 5280, Auth on 9280,
Firestore on 8280 and the emulator UI on 4280), and its compose project is named `punktown-e2e`, so
it runs beside `npm run emulators`, a dev server and other projects' e2e stacks without any of them
noticing.

## How the stack starts

The emulator image installs the firebase-tools release the lockfile pins, so the suite checks the
rules against the same emulator as the rules' own tests, and downloads the emulators while it's
built, so the stack starts without reaching the internet. Its healthcheck waits until Auth and
Firestore answer and Hosting serves the app, rather than for a port to open, and goes on checking
for as long as the container runs, so an emulator that dies turns it unhealthy.

The web app's e2e build (`npm run build:e2e` in the web app) reads `packages/apps/web/.env.e2e`:
the stack's `demo-punktown` project, which exists only in the emulators, and the stack's ports.

## Writing tests

The suites drive the UI, the way people use it, and check what the app wrote by reading Firestore
as the emulator's admin.

### Fixtures

- `testUser` is a Google account made for the test alone. Nothing in the stack acts on a new
  account, so one costs a single request, and every test makes the people it needs rather than
  sharing them: no test sees a crib another made, and there's nothing to clear between tests.
- `authenticatedPage` signs `testUser` in through the sign-in card's own Google button and waits
  for their meadow, which opens on the crib founded for them. The Auth emulator plays Google's
  sign-in popup, which lists its accounts to choose from.
- `teammate` is a second person, for inviting into `testUser`'s crib.
- `newPage` opens a browser of its own with nobody signed in, for someone arriving by a link, and
  `pageAs` one signed in as the given person. Asking for either doubles the test's timeout, since
  signing a second person in takes about as long again as the first.
- Every browser the fixtures open is kept off the internet by `guardEgress`. The stack's hosts go
  through, and so does Google's script loader, which the Firebase Auth SDK can't open a sign-in
  popup without; its files are fetched once per worker. The stylesheets and fonts the sign-in popup
  loads from outside get empty fakes, and anything else is refused and noted on the test's report
  as a refused request. A test stubs a host with `page.route`, which Playwright tries before the
  guard, or lets one through with `test.use({ externalHosts: [...] })`.

### Helpers

- **Driving the meadow** (`fixtures/util.ts`): `meadow` is its controls and `cribName` its
  heading; `openOptions` opens a page of the Options dialog; `renameCrib`, `makeInviteLink` and
  `joinByInvite` do what an owner and a guest do through it.
- **Reading what the app wrote:** `readDocument` reads a document as the admin, at the paths
  `@punktown/models` builds. Poll it with `expect.poll`: the meadow shows a write at once, before
  Firestore has it.
- **Signing in elsewhere:** `signInWithGoogleIdToken` signs in to Firebase with a Google ID token,
  as the terminal and the desktop app do with the one the connect page hands them, and
  `listenAsApp` plays one of them, listening on the loopback for it.

### Conventions

- Prefer role-based locators, found the way people find things. The meadow's crib name is its only
  `h1`; scope a form's fields to the form, since the Options dialog keeps other pages' fields in
  the page while it switches.
- Every crib starts out as "Mossbell Meadow", so a test that tells two apart renames one with
  `uniqueName` first.
- Waits on a crib opening take `meadowTimeout`: the first time someone signs in their crib is
  founded first, and every browser here draws the meadow in software, which a busy machine slows
  down a good deal.

## The suites

- `app`: signing in with Google, founding someone's first crib, and signing out.
- `crib`: a crib shared by everyone in it: its name and its clock, changed by one and seen by all.
- `people`: invite links: joining by one signed out or signed in, one withdrawn, one sent to
  someone already in, and taking someone out again.
- `connect`: the page that signs the terminal and the desktop app in through the browser.

## CI

`.github/workflows/e2e.yml` runs the suite on pull requests and merges to `master`. The
`run-e2e-tests` composite action installs one browser, builds the stack and runs `test:ci` for that
browser's project and one shard of the suite. Each browser's shards run as jobs of their own at the
same time, and a report job merges them into one HTML report, kept as an artifact of the run. A
failed shard also keeps the stack's logs. On CI the suite never reuses a running stack, runs one
worker per shard (a runner has the CPU to draw one meadow at a time in software), runs under Xvfb
for Firefox's sake, and each test gets retries before it counts as failed.

## Troubleshooting

- **Every sign-in fails, or the app talks to the real Firebase project.** The app being served
  isn't the e2e build. Run `npm run build:e2e --workspace @punktown/web`, or `stack:build`.
- **Every page is blank.** The stack started before the e2e build existed, and Hosting serves an
  empty folder. Build it, then restart the stack.
- **The stack won't start because a port is taken.** Another `punktown-e2e` stack is up, perhaps
  from another checkout. `npm run stack:stop` in that checkout, or `docker compose -p punktown-e2e
  down`.
