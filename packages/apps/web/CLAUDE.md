# Web app

This is the Firebase Hosting site and the frontend bundled into the desktop app.
Keep Firebase initialization isolated in `src/services`; credentials are supplied
through Vite environment variables and must never be committed.

The web app currently presents an isometric camera POC. Keep its scene and
edge-pan behaviour in `src/IsometricRtsDemo.tsx` and `src/edgePan.ts` rather than
changing shared core UI. The scene fills the viewport, and `src/LifeHud` is the
one floating life-sim tray over it. Its agents, clock and modes are sample data
and are labelled as such. Its options button opens `src/LifeHud/OptionsDialog`;
the Plugins page lists hand-entered MCP server addresses in memory only and does
not connect to them yet. Run `npm run dev --workspace @cribbit/web` from the
repository root for local development.

`src/theme.css` maps `DESIGN.md` onto the shadcn theme from `@cribbit/core`, so
shadcn components follow the Mossbell Meadow palette, Kalam and its radii.
Update both files together when the design system changes.
