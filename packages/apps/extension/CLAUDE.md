# Chrome extension

This workspace builds the Manifest V3 popup with Vite. Its shared React shell
and R3F scene come from `@cribbit/core`; keep extension-specific browser APIs
and permissions here. Add only the permissions required by a concrete feature.

The production bundle in `dist/` is loaded through Chrome's extension developer
mode. Validate the built manifest and entry paths after changing Vite inputs.
