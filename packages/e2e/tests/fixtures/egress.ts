/**
 * Keeps the browsers the suite drives off the internet, apart from the one
 * script Google sign-in can't start without.
 *
 * Every request a page makes passes through {@link guardEgress}. The stack's
 * own hosts are let through, Google's sign-in loader is let through, the
 * outside hosts the Auth emulator's sign-in popup styles itself from are
 * answered with fakes, and anything else is refused and recorded, so a request
 * nobody planned for shows up instead of quietly reaching a real service.
 *
 * A spec that stubs one of these hosts itself, with `page.route`, keeps its
 * stub: Playwright offers a request to the page's routes before the context's.
 *
 * The loader's files are fetched once per worker and handed to every later
 * page from memory, since a context with a route installed keeps no HTTP cache
 * of its own.
 */
// cspell:words fulfill gstatic -- Playwright's and Google's names, not ours to spell.
import type { BrowserContext, Request, Route } from "@playwright/test";

/**
 * The hosts the stack answers on, all published on the loopback, and where a
 * test listens as the terminal or the desktop app would.
 */
const stackHosts: ReadonlySet<string> = new Set(["127.0.0.1", "localhost", "[::1]"]);

/**
 * Google's script loader. The Firebase Auth SDK loads it before opening a
 * sign-in popup, the emulator's popup included, and opens no popup at all when
 * it can't.
 */
const runtimeHosts: ReadonlySet<string> = new Set(["apis.google.com"]);

/** A runtime file as its host answered it, kept so later pages get the same answer. */
type RuntimeFile = {
  readonly status: number;
  readonly headers: Record<string, string>;
  readonly body: Buffer;
};

/**
 * Headers that describe how the host sent a file rather than the file itself.
 * A fetched body is already decoded and its length known, so passing these on
 * would describe a body the page isn't given.
 */
const transferHeaders: ReadonlySet<string> = new Set([
  "content-encoding",
  "content-length",
  "transfer-encoding",
]);

/** Every runtime file fetched in this worker, by URL, for the rest of its run. */
const runtimeFiles = new Map<string, Promise<RuntimeFile>>();

const fetchRuntimeFile = async (route: Route): Promise<RuntimeFile> => {
  const response = await route.fetch();

  return {
    status: response.status(),
    headers: Object.fromEntries(
      Object.entries(response.headers()).filter(
        ([name]) => !transferHeaders.has(name.toLowerCase()),
      ),
    ),
    body: await response.body(),
  };
};

/**
 * Hands a page a runtime file, fetching it the first time any page in the
 * worker asks for it. Should the fetch fail, the file is forgotten so the next
 * page tries again, and this page's request goes out as it would have without
 * the guard.
 */
const fulfilRuntimeFile = async (route: Route, url: string): Promise<void> => {
  const file = runtimeFiles.get(url) ?? fetchRuntimeFile(route);

  runtimeFiles.set(url, file);

  try {
    await route.fulfill(await file);
  } catch {
    runtimeFiles.delete(url);
    // The page may have closed while the file was fetched, and then there's no one to answer.
    await route.fallback().catch(() => undefined);
  }
};

/** Lets a page read a fake from another origin, as the real hosts allow. */
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
};

/** How a fake answers: the status and body the real host would give. */
type FakeAnswer = {
  readonly status: number;
  readonly contentType: string;
  readonly body: string;
};

const emptyStylesheet: FakeAnswer = { status: 200, contentType: "text/css", body: "" };

/**
 * The fakes for the outside hosts the Auth emulator's sign-in popup styles
 * itself from. It works unstyled. The app itself bundles everything it loads.
 */
const fakes: Readonly<Record<string, FakeAnswer>> = {
  "unpkg.com": emptyStylesheet,
  "fonts.googleapis.com": emptyStylesheet,
  "fonts.gstatic.com": { status: 404, contentType: "text/plain", body: "Not found" },
};

/**
 * Whether a request may go out as it is: to the stack, to a host the test
 * opted into, or a URL that never leaves the browser.
 */
const isAllowed = (url: URL, extraHosts: readonly string[]): boolean => {
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return true;
  }

  return stackHosts.has(url.hostname) || extraHosts.includes(url.hostname);
};

/** Answers one request a guarded context makes: through, faked, or refused. */
const handle = async (
  route: Route,
  request: Request,
  extraHosts: readonly string[],
  refused: string[],
): Promise<void> => {
  const url = new URL(request.url());

  if (runtimeHosts.has(url.hostname) && request.method() === "GET") {
    await fulfilRuntimeFile(route, request.url());
    return;
  }

  if (isAllowed(url, extraHosts)) {
    await route.fallback();
    return;
  }

  const fake = fakes[url.hostname];

  if (fake !== undefined) {
    await route.fulfill(
      request.method() === "OPTIONS"
        ? { status: 204, headers: corsHeaders }
        : { ...fake, headers: corsHeaders },
    );
    return;
  }

  refused.push(request.url());
  // cspell:disable-next-line -- Playwright's name for a request the client blocked.
  await route.abort("blockedbyclient");
};

/**
 * Puts `context` behind the guard this module describes, letting `extraHosts`
 * through as well for a test that genuinely needs one of them.
 *
 * @returns The URLs refused so far, which grows as the context makes more
 *   requests, so the fixtures can note them on the test's report.
 */
export const guardEgress = async (
  context: BrowserContext,
  extraHosts: readonly string[] = [],
): Promise<readonly string[]> => {
  const refused: string[] = [];

  await context.route("**/*", (route, request) => handle(route, request, extraHosts, refused));

  return refused;
};
