/**
 * What went wrong inside the browsers a test drove, kept for its report.
 *
 * A test that fails on a page that crashed says only that it couldn't find
 * what it looked for; the page's own errors say why. They're attached to a
 * failed test alone, so a passing one's report stays quiet.
 */
// cspell:words weberror -- Playwright's name for the event, not ours to spell.
import type { BrowserContext, TestInfo } from "@playwright/test";

/**
 * Starts noting every uncaught error and `console.error` in any page of
 * `context`, the sign-in popup included, and returns the list they're added to.
 */
export const recordBrowserErrors = (context: BrowserContext): readonly string[] => {
  const errors: string[] = [];

  context.on("weberror", (webError) => {
    const error = webError.error();

    errors.push(`${webError.page()?.url() ?? "?"}: ${error.stack ?? error.message}`);
  });
  context.on("console", (message) => {
    if (message.type() === "error") {
      errors.push(`${message.page()?.url() ?? "?"}: console.error: ${message.text()}`);
    }
  });

  return errors;
};

/**
 * Attaches the browsers' errors to the test's report, if it didn't end as it
 * was meant to and there were any.
 */
export const attachBrowserErrors = async (
  testInfo: TestInfo,
  errors: readonly string[],
): Promise<void> => {
  if (testInfo.status === testInfo.expectedStatus || errors.length === 0) {
    return;
  }

  await testInfo.attach("browser errors", {
    body: errors.join("\n\n"),
    contentType: "text/plain",
  });
};
