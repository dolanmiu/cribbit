# Tauri desktop app

The Tauri shell intentionally reuses the Firebase web frontend rather than
forking the React UI. Rust host code belongs in `src-tauri`; frontend behaviour
belongs in `packages/apps/web` or `packages/core`.

`vite.config.ts` extends the web app's config, exported as `@cribbit/web/vite`,
and serves that frontend on port 1420 with its own cache and `dist`. Keep it
apart from the web dev server on 5173 so both can run at once.

Use `npm run dev --workspace @cribbit/desktop` for desktop development.
Building the desktop app requires the Rust toolchain and platform prerequisites
documented by Tauri.
