# Shared core

`@cribbit/core` is the only place for UI and scene code that multiple app
surfaces consume. Keep its browser-independent domain types portable to the CLI;
keep Three.js, DOM, and React rendering concerns in their own subdirectories.
Import `@cribbit/core/workspace.css` when consuming the shared workspace shell
so platform apps do not couple their styling to another app's source tree.

## shadcn/ui

Core is the shadcn package for every React DOM surface. Components live in
`src/ui/components` and are imported as `@cribbit/core/ui/components/<name>`.
Add them with `npx shadcn@latest add <name> -c packages/core`, which reads
`components.json` here. The Ink CLI cannot render these DOM components. Keep generated
files close to upstream (kebab-case names, no hand reformatting beyond
`npm run format`) so `shadcn add --diff` stays useful.

`src/ui/globals.css` holds Tailwind and the `b6sUj32Z6` preset tokens. Apps import
`@cribbit/core/globals.css` once rather than editing core's defaults. An app with
its own design system imports it from a theme stylesheet of its own, as the web
app's `src/theme.css` does, because `@theme` overrides such as fonts and radii
only apply inside the stylesheet that imports Tailwind. Its base layer
sets `body` colours from those variables, so app styles that colour the page
must target `body` (unlayered), not only `:root`.

Use React Testing Library to verify rendered behaviour. Do not export internals
just to test them. Always document public APIs with TSDoc that explains their
rationale or constraints rather than restating what they do.
