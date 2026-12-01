# Ink CLI

The CLI is a Node.js ESM executable rendered with Ink. Keep terminal-specific
input/output here and share only platform-neutral domain code with `@cribbit/core`.
Do not import browser components or Three.js into the CLI.

Use `npm run dev --workspace cribbit` to run it and pass a sample task as
an argument when checking its output.

The package is published to npm as `cribbit`, so its workspace name is
`cribbit` rather than `@cribbit/cli`. Because it is published, it declares its
own runtime dependencies even when the root also declares them. Publishing a
GitHub release runs `.github/workflows/npm-publish.yml`; bump `version` here
to match the release tag first.
