# Web app

This is the Firebase Hosting site and the frontend bundled into the desktop app.
Keep Firebase initialization isolated in `src/services`; credentials are supplied
through Vite environment variables and must never be committed.

The web app presents an isometric life-sim POC. `src/IsometricRtsDemo.tsx` only
composes the stage: `src/MeadowScenery` draws the landscape, `src/CameraRig` with
`src/useCameraPan.ts` and `src/edgePan.ts` pans the camera, and build mode is
described below. Keep this out of shared core UI until another surface needs it.
The scene fills the viewport, and `src/LifeHud` is the one floating life-sim tray
over it. Its agents and clock are sample data and are labelled as such, and Shop
is a placeholder mode. Its options button opens `src/LifeHud/OptionsDialog`; the
Plugins page lists hand-entered MCP server addresses in memory only and does not
connect to them yet.

## Build mode

Build mode lets the household raise walls (straight or 45° diagonal) on the grid
of `meadowLot`, then fit doors and windows into them. It is layered so that the
logic is pure and the scene is a thin event source:

- `src/building` holds browser-free domain code. `grid` has corners and the lot,
  `walls` has tile-length segments and drag runs, `openings` describes fittings as
  data, and `plan` is the immutable `BuildPlan` with its action reducer.
- `src/building/mode` is build mode's interaction as one pure reducer over
  `BuildModeEvent`s. `pendingAction` says what letting go would do; previews
  (`wallViews`) and commits both derive from it. `useBuildMode` wires it to React.
- `src/building/navigation` is the walkability graph for future path-finding. It
  works on quarter-tiles so diagonal walls split tiles exactly; `getNavNeighbours`
  plus a distance is all a path-finder (A*, say) needs. Doors are passable and
  windows are not, as `openingSpecs` declares.
- `src/Structures` draws the plan in every mode; `src/BuildLayer` adds the grid,
  corner marker and invisible ground picker only while building.

Test scene components with `@react-three/test-renderer`, querying with the
predicates in `src/sceneQueries.test-utils.ts`.

Run `npm run dev --workspace @cribbit/web` from the repository root for local
development.

`src/theme.css` maps `DESIGN.md` onto the shadcn theme from `@cribbit/core`, so
shadcn components follow the Mossbell Meadow palette, Kalam and its radii.
Update both files together when the design system changes.
