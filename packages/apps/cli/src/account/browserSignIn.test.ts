// @vitest-environment node
import { afterEach, describe, expect, it } from "vitest";

import { type BrowserSignIn, startBrowserSignIn } from "./browserSignIn";

const webUrl = "https://punktown.example";
const started: BrowserSignIn[] = [];

const start = async (): Promise<BrowserSignIn & { port: string; state: string }> => {
  const signIn = await startBrowserSignIn(webUrl);
  const { searchParams } = new URL(signIn.url);

  started.push(signIn);
  signIn.idToken.catch(() => {});

  return { ...signIn, port: searchParams.get("port")!, state: searchParams.get("state")! };
};

/** Posts the form the web app posts, as the browser would send it. */
const post = (port: string, fields: Record<string, string>, origin = webUrl): Promise<Response> => {
  return fetch(`http://127.0.0.1:${port}/callback`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Origin: origin },
    body: new URLSearchParams(fields),
  });
};

afterEach(() => {
  started.splice(0).forEach(({ close }) => close());
});

describe("startBrowserSignIn", () => {
  it("sends the person to the web app with its port and a one-off code", async () => {
    const { url, port, state } = await start();

    expect(url).toBe(`${webUrl}/connect?port=${port}&state=${state}`);
    expect(Number(port)).toBeGreaterThan(1023);
    expect(state).toMatch(/^[\w-]{32}$/);
  });

  it("takes the ID token the web app posts back with the code, and stops listening", async () => {
    const { port, state, idToken } = await start();
    const response = await post(port, { state, idToken: "google-id-token" });

    expect(response.status).toBe(200);
    expect(await response.text()).toContain("Head back to your terminal");
    expect(await idToken).toBe("google-id-token");
    await expect(post(port, { state, idToken: "again" })).rejects.toThrow();
  });

  it.each([
    ["the wrong code", { state: "guessed-wrong", idToken: "token" }, webUrl],
    ["no token", { idToken: "" }, webUrl],
    ["another site", {}, "https://elsewhere.example"],
  ])("turns away a post with %s", async (_case, fields, origin) => {
    const { port, state } = await start();
    const response = await post(port, { state, idToken: "token", ...fields }, origin);

    expect(response.status).toBe(400);
  });

  it("answers nothing but the web app's post", async () => {
    const { port } = await start();

    expect((await fetch(`http://127.0.0.1:${port}/callback`)).status).toBe(404);
    expect((await fetch(`http://127.0.0.1:${port}/`, { method: "POST" })).status).toBe(404);
  });

  it("gives up waiting when closed", async () => {
    const { idToken, close } = await start();

    close();

    await expect(idToken).rejects.toThrow("stopped");
  });
});
