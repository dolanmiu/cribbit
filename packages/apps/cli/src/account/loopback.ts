import { timingSafeEqual } from "node:crypto";
import type { ServerResponse } from "node:http";

/** A plain page for the browser tab a sign-in comes back to, in the meadow's colours. */
const page = (message: string): string =>
  `<!doctype html><meta charset="utf-8"><title>PunkTown</title>` +
  `<body style="font-family:system-ui;background:#eef3e6;color:#2f4a3a;display:grid;place-items:center;min-height:90vh">` +
  `<p style="font-size:1.25rem">${message}</p>`;

/**
 * Answers the browser that came back to the terminal from signing in. The
 * message is always the terminal's own words, never anything from the
 * request, so the page can't be made to show someone else's.
 */
export const answer = (response: ServerResponse, status: number, message: string): void => {
  response.writeHead(status, { "Content-Type": "text/html; charset=utf-8", Connection: "close" });
  response.end(page(message));
};

/** Whether `given` is the one-off code a sign-in was started with, compared in constant time. */
export const sameCode = (given: string, expected: string): boolean => {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);

  return a.length === b.length && timingSafeEqual(a, b);
};
