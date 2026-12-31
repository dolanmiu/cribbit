# Shared core

`@punktown/core` is the only place for UI code that multiple app surfaces
consume: today the web app and the extension's popup. Keep its
browser-independent domain types (`src/domain`, imported as
`@punktown/core/domain`) portable to the CLI; keep DOM and React rendering
concerns under `src/ui`.

- `src/ui/almanac.css` (`@punktown/core/almanac.css`) is Almanac, the look
  `packages/apps/web/DESIGN.md` describes: Tailwind and the shadcn tokens in
  navy, white and one ribbon red, set in Libre Franklin. An app imports it from
  its own theme stylesheet. It sets tokens only; a component never names a
  colour.
- `src/ui/views` (`@punktown/core/ui/views/<Name>`) is the view kit: one
  component for each kind of block a saved view can hold (`BlockKind` in
  `@punktown/crib/views`), `ViewBlocks`, which lays a reading out, and
  `ViewFrame`, the panel round it with its freshness line and its buttons.
  They're given data that's been checked already, so they never fetch, parse or
  guess. The web app loads them, with the zod and JSONata behind them, only once
  a view is opened. Add a kind of block to `blockData.ts` in `packages/crib` first, then
  draw it here.
- `gallery/` shows every component on a page of its own with made-up services,
  so the kit can be worked on without a crib: `npm run gallery --workspace
  @punktown/core`, on 127.0.0.1:5182. It isn't deployed.
- `src/ui/critters` (`@punktown/core/ui/critters/<Name>`) holds a critter's
  portrait, the question prompt, the review prompt (finished work to look
  over) and the task form, each with its own stylesheet. Where each sits (its width, the card around it) belongs to the
  app that places it.
- Components import their stylesheets; `src/ui/stylesheets.d.ts` lets core's
  own typecheck accept that, since the apps' Vite builds bundle them.

## shadcn/ui

Core is the shadcn package for every React DOM surface. Components live in
`src/ui/components` and are imported as `@punktown/core/ui/components/<name>`.
Add them with `npx shadcn@latest add <name> -c packages/core`, which reads
`components.json` here. The Ink CLI cannot render these DOM components. Keep generated
files close to upstream (kebab-case names, no hand reformatting beyond
`npm run format`) so `shadcn add --diff` stays useful.

`src/ui/globals.css` holds Tailwind and the `b6sUj32Z6` preset tokens. Apps import
`@punktown/core/globals.css` once rather than editing core's defaults. An app with
its own design system imports it from a theme stylesheet of its own, as the web
app's `src/theme.css` does, because `@theme` overrides such as fonts and radii
only apply inside the stylesheet that imports Tailwind. Its base layer
sets `body` colours from those variables, so app styles that colour the page
must target `body` (unlayered), not only `:root`.

Use React Testing Library to verify rendered behaviour. Do not export internals
just to test them. Always document public APIs with TSDoc that explains their
rationale or constraints rather than restating what they do.
