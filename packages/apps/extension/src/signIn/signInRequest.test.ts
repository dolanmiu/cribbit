import { describe, expect, it } from "vitest";

import { connectPageFor, newSignInCode, tokenFrom } from "./signInRequest";

const webOrigin = "https://cribbit-app.web.app";
/** An id as Chrome makes them: 32 letters from a to p. */
const extensionId = "p".repeat(32);
const code = "a1b2c3d4e5f6a1b2c3d4e5f6";
const signIn = { kind: "punktown-sign-in", state: code, idToken: "google-id-token" };

describe("newSignInCode", () => {
  it("makes a long code, fresh each time", () => {
    const first = newSignInCode();

    expect(first).toMatch(/^[\da-f]{48}$/);
    expect(newSignInCode()).not.toBe(first);
  });
});

describe("connectPageFor", () => {
  it("asks the web app's connect page to sign this extension in with the code", () => {
    const page = new URL(connectPageFor(`${webOrigin}/`, extensionId, code));

    expect(page.origin + page.pathname).toBe(`${webOrigin}/connect`);
    expect(Object.fromEntries(page.searchParams)).toEqual({
      app: "extension",
      extension: extensionId,
      state: code,
    });
  });
});

describe("tokenFrom", () => {
  it("takes the token from the web app's sign-in with the code it's waiting on", () => {
    expect(tokenFrom(signIn, webOrigin, { webOrigin, code })).toBe("google-id-token");
  });

  it.each([
    ["another site", signIn, "https://elsewhere.example", code],
    ["a sender Chrome can't name", signIn, undefined, code],
    ["no sign-in under way", signIn, webOrigin, null],
    ["another code", { ...signIn, state: "an-old-code-from-before" }, webOrigin, code],
    ["no token", { ...signIn, idToken: "" }, webOrigin, code],
    ["another kind of message", { ...signIn, kind: "hello" }, webOrigin, code],
    ["not a message at all", "punktown-sign-in", webOrigin, code],
    ["nothing", null, webOrigin, code],
  ])("believes nothing from %s", (_case, message, senderOrigin, waitingOn) => {
    expect(tokenFrom(message, senderOrigin, { webOrigin, code: waitingOn })).toBeNull();
  });
});
