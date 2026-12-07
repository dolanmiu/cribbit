# Web app

This is the Firebase Hosting site and the frontend bundled into the desktop app.
Keep Firebase initialization isolated in `src/services`; credentials are supplied
through Vite environment variables and must never be committed.

The web app presents an isometric life-sim POC. `src/IsometricRtsDemo.tsx` only
composes the stage: `src/MeadowScenery` draws the landscape, `src/CameraRig` with
`src/useCameraPan.ts` and `src/edgePan.ts` pans the camera, and build mode is
described below. Keep this out of shared core UI until another surface needs it.
The scene fills the viewport, and `src/LifeHud` is the one floating life-sim tray
over it. Its critters and clock are sample data and are labelled as such, and Shop
is a placeholder mode. Its options button opens `src/LifeHud/OptionsDialog`; the
Plugins page lists hand-entered MCP server addresses in memory only and does not
connect to them yet.

## Signing in

Signing in is compulsory: `src/App.tsx` shows `src/SignInPage` until someone has
signed in with Google, and only then mounts the meadow. A crib lives in
Firestore and is shared with the people its owner invites, so there is no
signed-out play.

- `src/account/account.ts` is the seam: `Accounts` watches who is signed in and
  signs in or out. `firebaseAccounts` implements it over Firebase Auth (a Google
  popup); tests hand the app `createFakeAccounts()` instead of mocking Auth.
- `useAccount` turns it into page states. While Auth is still restoring a
  session only the meadow shows, so returning visitors never see the card flash.
- Inside the meadow, `useSignedIn()` gives the account and `signOut`; the
  Options dialog's Account page uses it.
- A build with no `VITE_FIREBASE_*` values renders the sign-in page with signing
  in unavailable. Set `VITE_FIREBASE_EMULATORS=true` to use the local Auth
  emulator instead of the real project.
- The desktop app wraps this build, but Google refuses sign-in inside embedded
  webviews, so desktop stops at the sign-in page until it signs in through the
  system browser.

## Critters and their needs

A critter is an agent as it lives in the meadow: core's `AgentSummary` plus a
species, a task and life-sim needs. "Agent" stays the word for the AI agent
itself (core, the CLI and the docs); "critter" is its resident in the meadow.

- `src/critters` is browser-free. `needs/needs.ts` describes the six needs as
  data (drain and refill per meadow hour, what a critter does to tend each, and
  how it feels when one runs low) plus how each agent status speeds up or eases some
  drains. `passMinute` steps one critter's needs by a meadow minute: needs drain,
  the tended one refills until topped up, and a critter left alone goes to tend
  its lowest need once that is nearly empty. `needViews` derives a bar's colour
  band and the mood line.
- `src/meadowLife` holds the meadow clock and the household in one state, so the
  clock's speed (pause, play, fast) sets the pace of every need. `useMeadowLife`
  runs the single timer; `MeadowClock` only displays it.
- `src/LifeHud/NeedsCard` raises the selected critter's needs over the tray in
  Live mode, as `BuildPalette` does in Build mode. The tray owns the selection,
  so `CritterRoster` and the card always agree on who is in view. The roster
  flags any critter running low on a need it isn't tending yet (`findUnmetNeed`)
  with a thought bubble, so the household reads at a glance.

## Build mode

Build mode lets the household draw walls freely on `meadowLot` (straight,
curved or closed into loops), then fit doors and windows anywhere along them.
There is no grid. It is layered so that the logic is pure and the scene is a
thin event source:

- `src/building` holds browser-free domain code. `geometry` has points, paths,
  crossings and stroke smoothing; `lot` is the buildable area; `walls` turns a
  hand-drawn stroke into wall paths; `openings` describes fittings as data and
  where they fit.
- `src/building/plan` is the immutable `BuildPlan`: a graph of joints (nodes)
  and walls (paths between them), plus fittings at offsets along walls. Its
  reducer joins new walls into what stands (splitting where they cross or end on
  a wall, merging walls that carry on smoothly), and `findRooms` traces the
  enclosed faces of the graph as indoor rooms.
- `src/building/mode` is build mode's interaction as one pure reducer over
  `BuildModeEvent`s. `pendingAction` says what letting go would do; previews
  (`previewAction`) and commits both derive from it. `useBuildMode` wires it to
  React.
- `src/building/navigation` is for future path-finding. Walls run at any angle,
  so the lot is sampled as a fine grid of nav cells and a step is blocked when it
  crosses a wall. `getNavNeighbours` plus a distance is all a path-finder (A*,
  say) needs. Doors are passable and windows are not, as `openingSpecs` declares.
- `src/Structures` draws the plan in every mode: walls as ribbon meshes along
  their paths, round posts at joints and floors for rooms. `src/BuildLayer` adds
  the lot pad, cursor marker and invisible ground picker only while building.

Test scene components with `@react-three/test-renderer`, querying with the
predicates in `src/sceneQueries.test-utils.ts`.

Run `npm run dev --workspace @cribbit/web` from the repository root for local
development.

`src/theme.css` maps `DESIGN.md` onto the shadcn theme from `@cribbit/core`, so
shadcn components follow the Mossbell Meadow palette, Kalam and its radii.
Update both files together when the design system changes.
