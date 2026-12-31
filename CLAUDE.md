# PunkTown workspace

PunkTown is a TypeScript ESM npm monorepo managed by npm workspaces and Turborepo.
The browser-facing apps share React UI and Three.js scene code from `packages/core`.

## Structure

- `packages/apps/web` is the Firebase Hosting website and the frontend embedded by Tauri.
- `packages/apps/desktop` is a Tauri shell around the web build, which also
  runs the agents of checkouts on its computer, as the terminal does.
- `packages/apps/extension` is the Manifest V3 Chrome extension: a popup onto
  your crib, and a toolbar badge counting the critters waiting on you.
- `packages/apps/cli` is the Ink terminal surface, to be published to npm as `punktown`.
- `packages/apps/server` is PunkTown's server: a Node process that runs the
  cribs their owners chose to host.
- `packages/core` owns shared React components, the meadow's theme, and domain types.
- `packages/crib` is how a crib runs: the clock, critters' needs, sharing
  critters out between runners, working through a critter's tasks with its
  agent, and the Firestore writes behind it. Every runner (web, CLI, server
  and desktop) shares it, so it stays browser-free.
- `packages/models` is the shape of every Firestore document, with a schema per
  document that the rules are generated from.
- `packages/firestore-rules` writes the Firestore rules in typed TypeScript and
  tests them against the emulator.
- `packages/e2e` is the web app's end-to-end suite: Playwright in Chromium and
  Firefox against the Firebase emulators in Docker, serving the app's e2e build.
- `packages/docs` is the Docusaurus documentation site, deployed to GitHub Pages.
- Root TypeScript, Vitest, and Turbo configuration is shared by every workspace.

## Conventions

- Do not add attribution to Claude or Copilot/Co-pilot in commits or PRs,
  including Co-authored-by trailers.
- When a change is ready, always put it on a branch, open a PR, wait for CI to
  go green, then merge it. Don't wait to be asked.
- Say "town" wherever people or agents read it: the apps, the terminal, the tools
  and the docs. Code and Firestore keep the older name, `crib`, for the same thing.
- Keep changes inside the owning workspace; promote code to `packages/core` only
  when at least two surfaces genuinely share it.
- For React composition, keep child components in subfolders under their parent; place components shared by multiple parents at their lowest common parent.
- Prefer small, readable files with one clear responsibility. Aim for about 300
  lines; ESLint's `max-lines` rejects any source file over 400, so split before then.
- Prefer declarative code: describe behaviour as data and pure functions (lookup
  tables, reducers, derived views) and keep imperative handlers thin.
- Write every function as an arrow assigned to a const (`export const myFunc = () => …`),
  never with the `function` keyword; ESLint rejects it. Methods keep their shorthand, and
  only a generator may still use `function*`.
- Write tests with React Testing Library for UI behaviour. Do not expose private
  functions solely to make them testable; test observable behaviour instead.
- When two or more workspaces use a dependency, declare it once at the repository root so they share one version and upgrades happen in one place.
- Always write TSDoc for public APIs, explaining why they exist rather than what
  they do.
- Keep browser-only APIs out of shared domain modules and the CLI.
- Use strict TypeScript, ESM imports, and explicit types at package boundaries.
- Keep credentials out of source control; use local environment files or the
  deployment provider's secret configuration.

## Common commands

- `npm run dev --workspace @punktown/web`
- `npm run build`
- `npm run lint`
- `npm run typecheck`
- `npm test`
- `npm run test:coverage`
- `npm run test:ui`
- `npm run test:e2e --workspace punktown`, the terminal end to end against the emulators
- `npm run stack:build --workspace @punktown/e2e`, then `npm run test:unix --workspace @punktown/e2e`,
  the web app end to end in Docker

See each workspace's nested `CLAUDE.md` for implementation-specific guidance.
