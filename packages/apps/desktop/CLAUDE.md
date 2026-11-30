# Tauri desktop app

The Tauri shell intentionally reuses the Firebase web frontend rather than
forking the React UI. Rust host code belongs in `src-tauri`; frontend behaviour
belongs in `packages/apps/web` or `packages/core`.

Use `npm run tauri:dev --workspace @cribbit/desktop` for desktop development.
Building the desktop app requires the Rust toolchain and platform prerequisites
documented by Tauri.
