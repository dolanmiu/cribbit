/**
 * The fixtures every spec builds on: the people it acts as, signed-in browsers
 * for them, and the guard that keeps those browsers off the internet, noting
 * what went wrong in them for a test that fails.
 */
import {
  type BrowserContext,
  expect,
  type Page,
  test as base,
  type TestInfo,
} from "@playwright/test";

import { createTestUser, type TestUser } from "../emulator/accounts";
import { attachBrowserErrors, recordBrowserErrors } from "./browserErrors";
import { guardEgress } from "./egress";
import { meadow, meadowTimeout, signInWithGoogle } from "./util";

/**
 * Notes on the test's report each request {@link guardEgress} refused, so an
 * outside call nobody planned for is visible in the report rather than only as
 * a page that quietly went without.
 */
const reportRefusedRequests = (testInfo: TestInfo, refused: readonly string[]): void => {
  for (const url of new Set(refused)) {
    testInfo.annotations.push({ type: "refused request", description: url });
  }
};

/**
 * Opens the app, signs in as `account` and waits for the meadow, which opens
 * once their crib has: the one they own, founded the first time they sign in.
 */
const signInToMeadow = async (page: Page, account: TestUser): Promise<void> => {
  await page.goto("/");
  await signInWithGoogle(page, account);
  await expect(meadow(page)).toBeVisible({ timeout: meadowTimeout });
};

export const test = base.extend<{
  /**
   * The person most tests act as: a Google account made for this test alone,
   * so the crib it signs in to is its own and starts from nothing.
   */
  testUser: TestUser;
  /** A page signed in as `testUser`, showing their meadow. */
  authenticatedPage: Page;
  /** A second person, for inviting into `testUser`'s crib, made for this test alone too. */
  teammate: TestUser;
  /**
   * Opens a browser of its own with nobody signed in, for someone arriving by
   * a link, such as an invite. Each call is a separate browser context, so the
   * people share no session, storage or socket, just as two people on two
   * machines wouldn't.
   */
  newPage: () => Promise<Page>;
  /** Opens a browser of its own, as {@link newPage} does, and signs `account` in to their meadow. */
  pageAs: (account: TestUser) => Promise<Page>;
  /**
   * Hosts beyond the stack that a test's browsers may reach, set with
   * `test.use`. Every other outside host is faked or refused; see
   * {@link guardEgress}.
   */
  externalHosts: readonly string[];
}>({
  testUser: async ({ request }, use) => {
    await use(await createTestUser(request, { label: "owner", displayName: "Olive Owner" }));
  },

  teammate: async ({ request }, use) => {
    await use(await createTestUser(request, { label: "teammate", displayName: "Tom Teammate" }));
  },

  authenticatedPage: async ({ page, testUser }, use) => {
    await signInToMeadow(page, testUser);
    await use(page);
  },

  // A context made with `browser.newContext` takes none of the config's `use`
  // options, so the base URL and the device profile are handed over
  // explicitly, making every person's browser the one the default page gets.
  newPage: async (
    { browser, baseURL, viewport, userAgent, deviceScaleFactor, isMobile, hasTouch, externalHosts },
    use,
    testInfo,
  ) => {
    const contexts: BrowserContext[] = [];
    const refused: (readonly string[])[] = [];
    const errors: (readonly string[])[] = [];

    // Someone else's browser signs a second person in, which takes about as
    // long again as the first.
    testInfo.setTimeout(testInfo.timeout * 2);

    await use(async () => {
      const context = await browser.newContext({
        baseURL,
        viewport,
        userAgent,
        deviceScaleFactor,
        isMobile,
        hasTouch,
      });

      contexts.push(context);
      // The fixture's own context is guarded and watched by the `context`
      // override below; one made here isn't, so it's done by hand.
      refused.push(await guardEgress(context, externalHosts));
      errors.push(recordBrowserErrors(context));

      return context.newPage();
    });

    await Promise.all(contexts.map((context) => context.close()));
    reportRefusedRequests(testInfo, refused.flat());
    await attachBrowserErrors(testInfo, errors.flat());
  },

  pageAs: async ({ newPage }, use) => {
    await use(async (account) => {
      const page = await newPage();

      await signInToMeadow(page, account);

      return page;
    });
  },

  externalHosts: [[], { option: true }],

  // Every page a test opens in its default context, the sign-in popup and a
  // second tab included, goes through the guard, and has its errors noted.
  context: async ({ context, externalHosts }, use, testInfo) => {
    const refused = await guardEgress(context, externalHosts);
    const errors = recordBrowserErrors(context);

    await use(context);
    reportRefusedRequests(testInfo, refused);
    await attachBrowserErrors(testInfo, errors);
  },
});

export { expect };
