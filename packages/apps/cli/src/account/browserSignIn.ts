import { randomBytes, timingSafeEqual } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";

/** A sign-in under way in the browser: where to send the person, and what comes back. */
export type BrowserSignIn = {
  /** The web app's page that signs the terminal in. */
  readonly url: string;
  /** Google's ID token, once the person has connected in the browser. */
  readonly idToken: Promise<string>;
  /** Stops listening, if the person gives up first. */
  readonly close: () => void;
};

/** The most a form carrying a state code and an ID token could need. */
const largestBody = 16 * 1024;

const page = (message: string): string =>
  `<!doctype html><meta charset="utf-8"><title>Cribbit</title>` +
  `<body style="font-family:system-ui;background:#eef3e6;color:#2f4a3a;display:grid;place-items:center;min-height:90vh">` +
  `<p style="font-size:1.25rem">${message}</p>`;

const readBody = (request: IncomingMessage): Promise<string> => {
  return new Promise((resolve, reject) => {
    let body = "";

    request.setEncoding("utf8");
    request.on("data", (chunk: string) => {
      body += chunk;

      if (body.length > largestBody) {
        reject(new Error("The sign-in form was too large."));
        request.destroy();
      }
    });
    request.on("end", () => resolve(body));
    request.on("error", reject);
  });
};

const sameCode = (given: string, expected: string): boolean => {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);

  return a.length === b.length && timingSafeEqual(a, b);
};

const answer = (response: ServerResponse, status: number, message: string): void => {
  response.writeHead(status, { "Content-Type": "text/html; charset=utf-8", Connection: "close" });
  response.end(page(message));
};

/**
 * Starts signing the terminal in through the web app. A terminal can't show
 * Google's sign-in, so it listens on this computer only, on a port the system
 * picks, and sends the person to the web app with that port and a one-off
 * code. The web app signs in with Google and posts the ID token back here.
 *
 * Only a post from the web app carrying the code is accepted, so another page
 * or program can't sign the terminal in as someone else. The first good one
 * ends the listening.
 */
export const startBrowserSignIn = async (webUrl: string): Promise<BrowserSignIn> => {
  const state = randomBytes(24).toString("base64url");
  const webOrigin = new URL(webUrl).origin;
  let settle: { resolve: (token: string) => void; reject: (error: Error) => void } | undefined;
  const idToken = new Promise<string>((resolve, reject) => (settle = { resolve, reject }));

  const server = createServer((request, response) => {
    if (request.method !== "POST" || request.url !== "/callback") {
      answer(response, 404, "Nothing here.");
      return;
    }

    readBody(request)
      .then((body) => {
        const form = new URLSearchParams(body);
        const token = form.get("idToken") ?? "";

        if (
          request.headers.origin !== webOrigin ||
          !sameCode(form.get("state") ?? "", state) ||
          token.length === 0
        ) {
          answer(response, 400, "This sign-in didn't come from your terminal.");
          return;
        }

        answer(response, 200, "You're signed in. Head back to your terminal.");
        server.close();
        settle?.resolve(token);
      })
      .catch(() => answer(response, 400, "That didn't go through. Try again."));
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  const url = new URL("/connect", webUrl);

  url.search = new URLSearchParams({ port: String(port), state }).toString();

  return {
    url: url.toString(),
    idToken,
    close: () => {
      server.close();
      settle?.reject(new Error("Signing in was stopped."));
    },
  };
};
