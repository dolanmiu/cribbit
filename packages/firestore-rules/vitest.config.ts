import { defineConfig } from "vitest/config";

/**
 * The rules are tested against the real Firestore emulator, which `npm test`
 * starts around this run, so these tests stay out of the root config that runs
 * every other package in jsdom with no emulator.
 */
export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    // Every hook is a round trip to the emulator, so hooks get the tests'
    // allowance; loading the rules sets a longer one of its own.
    testTimeout: 20_000,
    hookTimeout: 20_000,
  },
});
