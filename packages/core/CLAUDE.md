# Shared core

`@cribbit/core` is the only place for UI and scene code that multiple app
surfaces consume. Keep its browser-independent domain types portable to the CLI;
keep Three.js, DOM, and React rendering concerns in their own subdirectories.
Import `@cribbit/core/workspace.css` when consuming the shared workspace shell
so platform apps do not couple their styling to another app's source tree.

Use React Testing Library to verify rendered behaviour. Do not export internals
just to test them. Always document public APIs with TSDoc that explains their
rationale or constraints rather than restating what they do.
