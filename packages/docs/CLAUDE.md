# Docs site

This is the Docusaurus documentation site published to GitHub Pages at
https://dolanmiu.github.io/punktown/. It lives under `packages/` rather than
`packages/apps/` because it documents the product instead of being a surface
people use it through.

Write pages as Markdown in `docs/`; the sidebar is generated from that folder,
ordered by each page's `sidebar_position`. Keep the landing page in
`src/pages/index.tsx` and its sections in `src/components`. Colours and type
follow Almanac, the look in `packages/apps/web/DESIGN.md`.

Run `npm run dev --workspace @punktown/docs` to preview locally. Merging to
`master` deploys the site through `.github/workflows/docs.yml`.
