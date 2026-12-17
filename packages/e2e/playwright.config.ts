import { defineConfig, devices } from "@playwright/test";

/**
 * Where the suite finds the web app: the Hosting emulator, which serves the
 * app's e2e build as production's Hosting serves the real one. A run against
 * another server, such as a Vite dev server started with `--mode e2e`, sets
 * this to that server's address.
 */
const appUrl = process.env["E2E_APP_URL"] ?? "http://127.0.0.1:5280";

const onCi = process.env["CI"] !== undefined;

/**
 * See https://playwright.dev/docs/test-configuration.
 */
export default defineConfig({
  testDir: "./tests",
  /* Signing in goes through Google's popup and opens the meadow, which every
   * browser here draws in software, so a test that signs two people in needs
   * more than Playwright's default. */
  timeout: 60_000,
  /* Kept short so a page that stops rendering fails the assertion waiting on
   * it, rather than passing late and quietly stretching the whole suite. */
  expect: { timeout: 15_000 },
  fullyParallel: true,
  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: onCi,
  retries: onCi ? 2 : 0,
  /* Workers share one stack, which holds because every test signs in as
   * people of its own, made for it. Each browser draws the meadow in
   * software, so more workers than this mostly wait on the CPU, and a CI
   * runner has the CPU for one: there, the shards run the suite side by side
   * instead, across machines, each with a stack of its own. */
  workers: onCi ? 1 : 2,
  /* On CI each shard writes a blob of its results for a later job to merge
   * into the one HTML report, and lists each test as it runs so the job log
   * reads on its own. Locally the HTML report is written directly. */
  reporter: onCi ? [["list"], ["blob"]] : "html",
  use: {
    baseURL: appUrl,
    /* Actions have no timeout by default, so a click aimed at an element that
     * never renders would otherwise wait out the whole test. */
    actionTimeout: 15_000,
    trace: "on-first-retry",
    video: "retain-on-failure",
  },

  /* The suite runs in both because a browser can report the same page
   * differently, and the app can depend on a report without anyone noticing.
   * Every test runs in each unless it says why it cannot.
   *
   * The meadow is drawn with WebGL, which neither browser has a GPU for on a
   * CI runner. Chromium draws it in software as it is (Playwright starts it
   * allowing SwiftShader), but Firefox on Linux refuses WebGL in software
   * unless forced to, and the app can't start without it. */
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    {
      name: "firefox",
      use: {
        ...devices["Desktop Firefox"],
        launchOptions: { firefoxUserPrefs: { "webgl.force-enabled": true } },
      },
    },
  ],

  /* Starts the stack unless one is already up, attached, so it stops when the
   * run ends: a SIGTERM has compose stop it, where the SIGKILL Playwright
   * sends by default would leave it running. The Hosting emulator starts after
   * Auth and Firestore, so the app answering means the stack is ready. On CI a
   * fresh stack is always started. */
  webServer: {
    command: "docker compose up",
    url: appUrl,
    timeout: 5 * 60_000,
    reuseExistingServer: !onCi,
    gracefulShutdown: { signal: "SIGTERM", timeout: 30_000 },
    stdout: "pipe",
    stderr: "pipe",
  },
});
