# Server

PunkTown's server is a Node process that runs the cribs their owners chose to
host, so life goes on in them with nobody there. It is one more runner: it
runs each hosted crib with `runCrib` from `@punktown/crib/firestore`, as the
terminal runs its checkout's critter, under the same Firestore rules. Keep
the crib logic in `@punktown/crib`; this package only finds the hosted cribs
and keeps them running. See `packages/docs/docs/running-a-crib.md`
(Hosted cribs) for the design.

## Layout

- `main.ts` is the entry point: it signs in, follows the hosted cribs and the
  roster, and runs its share of the cribs until `SIGTERM` or `SIGINT`, when it
  leaves them all, and the roster, so their critters are free at once.
- `services/firebase.ts` signs in as PunkTown's own account. It mints a custom
  token carrying the `server` claim with the Admin SDK, then signs in to the
  client SDK every runner uses, so the rules hold the server to the same
  liveness and lease checks. Never write to Firestore through the Admin SDK:
  it skips the rules. `services/firebaseConfig.ts` reads the same
  `VITE_FIREBASE_*` settings as the web app and the terminal.
- `hostedCribs.ts` follows the ids of the cribs marked hosted.
- `cribHost.ts` keeps exactly those cribs running, one runner each, leaving
  any that drop off the list and trying again after a crib whose watch fails.
- `serverRoster.ts` puts the server on the roster of servers (`servers/`),
  beating, and follows who else is running; `shareOut.ts` picks its share of
  the hosted cribs by rendezvous hashing, so `main.ts` hosts only those.
- `serverAccount.ts` is the account the server signs in as and the runner it
  runs each crib with: kind `server`, offering the critters with no home.
- `grantHosting.ts` and `hostingClaim.ts` hand out the `hosted` claim by
  hand until billing does: `npm run grant-hosting -- <uid or email> [--revoke]`.

## Running it

`npm run serve` runs it from source with the web app's `.env.local`; add
`VITE_FIREBASE_EMULATORS=true` to use the emulators, and
`FIREBASE_AUTH_EMULATOR_HOST` or `FIRESTORE_EMULATOR_HOST` if they listen
somewhere other than `firebase.json`'s ports. Against the real project it
needs Application Default Credentials, to mint its token. `npm run build`
writes `dist/server.js` and `dist/grantHosting.js`, with PunkTown's packages
bundled in and Firebase left as dependencies.

`Dockerfile.server` at the repository's root builds it into an image, and
`.github/workflows/deploy-server.yml` runs that as a Cloud Run worker pool.
Deploying is off until the `DEPLOY_SERVER` repository variable is `true`; the
docs' "Running it on Google Cloud" lists what turning it on takes. If the
built server imports a new package, the Dockerfile has to install it too.

The tests never touch Firebase: `cribHost` takes the running of a crib as a
function, and the rest run on `@punktown/crib/testing/fakeFirestore`.
