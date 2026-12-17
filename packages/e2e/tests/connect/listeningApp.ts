/**
 * Plays the terminal, or the desktop app, waiting on this computer for the
 * browser to hand back a sign-in.
 */
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

/** What the connect page posted back. */
export type HandedBack = { readonly state: string; readonly idToken: string };

/** An app listening on the loopback, as the terminal does while someone signs it in. */
export type ListeningApp = {
  readonly port: number;
  /** Resolves with the first sign-in posted to the app's callback. */
  readonly handedBack: Promise<HandedBack>;
  readonly close: () => Promise<void>;
};

const readBody = async (request: AsyncIterable<Buffer>): Promise<string> => {
  const chunks: Buffer[] = [];

  for await (const chunk of request) {
    chunks.push(chunk);
  }

  return Buffer.concat(chunks).toString("utf8");
};

/**
 * Listens on a free port of the IPv4 loopback for the form the connect page
 * posts to `/callback`, and answers it with a page of its own, as the terminal
 * does, so the browser has somewhere to land.
 */
export const listenAsApp = async (): Promise<ListeningApp> => {
  let resolve: (handed: HandedBack) => void = () => undefined;
  const handedBack = new Promise<HandedBack>((settle) => {
    resolve = settle;
  });

  const server = createServer((request, response) => {
    if (request.method !== "POST" || request.url !== "/callback") {
      response.writeHead(404).end();
      return;
    }

    void readBody(request).then((body) => {
      const form = new URLSearchParams(body);

      resolve({ state: form.get("state") ?? "", idToken: form.get("idToken") ?? "" });
      response
        .writeHead(200, { "Content-Type": "text/html" })
        .end("<!doctype html><title>Signed in</title><h1>You can close this tab</h1>");
    });
  });

  await new Promise<void>((listening) => server.listen(0, "127.0.0.1", listening));

  return {
    port: (server.address() as AddressInfo).port,
    handedBack,
    close: () =>
      new Promise((closed) => {
        server.closeAllConnections();
        server.close(() => closed());
      }),
  };
};
