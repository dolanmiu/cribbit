import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createFakeAccounts } from "../account/fakeAccounts.test-utils";
import { App } from "../App";

vi.mock("@react-three/fiber", async () => {
  const React = await import("react");

  return { Canvas: () => React.createElement("canvas", { "data-testid": "r3f-canvas" }) };
});

const state = "a-long-enough-state-1234";

/** Catches the forms the page submits, rather than leaving the page. */
const catchSubmits = (): { action: string; method: string; fields: object }[] => {
  const sent: { action: string; method: string; fields: object }[] = [];

  const submit = vi.spyOn(HTMLFormElement.prototype, "submit");

  // The form submitting is the call's `this`, which the mock keeps for each call.
  submit.mockImplementation(() => {
    const form = submit.mock.contexts.at(-1) as HTMLFormElement;

    sent.push({
      action: form.action,
      method: form.method,
      fields: Object.fromEntries(new FormData(form)),
    });
  });

  return sent;
};

const renderConnect = (search: string, accounts = createFakeAccounts().accounts) => {
  render(
    <App
      backend={{ accounts, cribs: {} as never, people: {} as never }}
      location={{ pathname: "/connect", search }}
    />,
  );

  return { accounts, user: userEvent.setup() };
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ConnectPage", () => {
  it("signs in with Google when asked, and posts the token to the terminal on this computer", async () => {
    const sent = catchSubmits();
    const { accounts, user } = renderConnect(`?port=5123&state=${state}`);

    expect(screen.getByRole("heading", { name: "Connect your terminal" })).toBeInTheDocument();
    expect(accounts.googleIdToken).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Connect with Google" }));

    expect(sent).toEqual([
      {
        action: "http://127.0.0.1:5123/callback",
        method: "post",
        fields: { state, idToken: "google-id-token" },
      },
    ]);
    expect(screen.getByText("You're signed in. Head back to your terminal.")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("names the desktop app when it's the one asking, and posts the token to it", async () => {
    const sent = catchSubmits();
    const { user } = renderConnect(`?port=5123&state=${state}&app=desktop`);

    expect(screen.getByRole("heading", { name: "Sign in the Cribbit app" })).toBeInTheDocument();
    expect(screen.getByText(/pressed Continue with Google in it/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Connect with Google" }));

    expect(sent).toEqual([
      {
        action: "http://127.0.0.1:5123/callback",
        method: "post",
        fields: { state, idToken: "google-id-token" },
      },
    ]);
    expect(screen.getByText("You're signed in. Head back to the Cribbit app.")).toBeInTheDocument();
  });

  it("waits for Google, and lets the visitor try again if it fails", async () => {
    const fake = createFakeAccounts();
    let fail: (error: unknown) => void = () => {};
    vi.mocked(fake.accounts.googleIdToken).mockImplementationOnce(
      () => new Promise<string>((_resolve, reject) => (fail = reject)),
    );
    const { user } = renderConnect(`?port=5123&state=${state}`, fake.accounts);

    await user.click(screen.getByRole("button", { name: "Connect with Google" }));

    expect(screen.getByRole("button", { name: "Connect with Google" })).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent("window that opened");

    fail(new Error("auth/popup-closed-by-user"));

    expect(await screen.findByText("That didn't go through. Try again.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Connect with Google" })).toBeEnabled();
  });

  it.each([
    ["no request at all", ""],
    ["a port a program can't listen on", `?port=80&state=${state}`],
    ["a port that isn't a number", `?port=web&state=${state}`],
    ["a code too short to be the terminal's", "?port=5123&state=short"],
    ["an app Cribbit doesn't have", `?port=5123&state=${state}&app=phone`],
  ])("offers nothing to press for %s", (_case, search) => {
    renderConnect(search);

    expect(screen.getByText(/didn't come from Cribbit on this computer/)).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("says signing in isn't set up on a build with no Firebase configuration", () => {
    render(<App backend={null} location={{ pathname: "/connect", search: `?port=5123` }} />);

    expect(screen.getByText("Signing in isn't set up on this build yet.")).toBeInTheDocument();
  });
});
