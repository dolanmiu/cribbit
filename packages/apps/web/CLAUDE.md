# Web app

This is the Firebase Hosting site and the frontend bundled into the desktop app.
Keep Firebase initialization isolated in `src/services`; credentials are supplied
through Vite environment variables and must never be committed.

The shared shell and 3D scene come from `@cribbit/core`. Keep route- and
deployment-specific composition here. Run `npm run dev --workspace @cribbit/web`
from the repository root for local development.
