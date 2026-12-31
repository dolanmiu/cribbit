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

/** An id as Chrome makes them: 32 letters from a to p. */
const extensionId = "p".repeat(32);

/** Chrome's messaging as a page sees it, with the extension answering `reply`. */
const stubExtension = (reply: unknown) => {
  const sendMessage = vi.fn((_id: string, _message: unknown, answer: (reply: unknown) => void) =>
    answer(reply),
  );

  vi.stubGlobal("chrome", { runtime: { sendMessage } });

  return sendMessage;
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
  vi.unstubAllGlobals();
});

describe("ConnectPage", () => {
  it("signs in with Google when asked, and posts the token to the terminal on this computer", async () => {
    const sent = catchSubmits();
    const { accounts, user } = renderConnect(`?port=5123&state=${state}`);

    expect(screen.getByRole("heading", { name: "Connect your terminal" })).toBeInTheDocument();
    expect(accounts.googleIdToken).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Continue with Google" }));

    expect(sent).toEqual([
      {
        action: "http://127.0.0.1:5123/callback",
        method: "post",
        fields: { state, idToken: "google-id-token" },
      },
    ]);
    expect(
      await screen.findByText("You're signed in. Head back to your terminal."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("names the desktop app when it's the one asking, and posts the token to it", async () => {
    const sent = catchSubmits();
    const { user } = renderConnect(`?port=5123&state=${state}&app=desktop`);

    expect(screen.getByRole("heading", { name: "Sign in the PunkTown app" })).toBeInTheDocument();
    expect(screen.getByText(/pressed Continue with Google in it/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Continue with Google" }));

    expect(sent).toEqual([
      {
        action: "http://127.0.0.1:5123/callback",
        method: "post",
        fields: { state, idToken: "google-id-token" },
      },
    ]);
    expect(
      await screen.findByText("You're signed in. Head back to the PunkTown app."),
    ).toBeInTheDocument();
  });

  it("hands the extension the token in this browser, and says where to find it", async () => {
    const sendMessage = stubExtension({ signedIn: true });
    const { user } = renderConnect(`?app=extension&extension=${extensionId}&state=${state}`);

    expect(
      screen.getByRole("heading", { name: "Sign in PunkTown's extension" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Continue with Google" }));

    expect(sendMessage).toHaveBeenCalledWith(
      extensionId,
      { kind: "punktown-sign-in", state, idToken: "google-id-token" },
      expect.any(Function),
    );
    expect(
      await screen.findByText("You're signed in. Open PunkTown from your browser's toolbar."),
    ).toBeInTheDocument();
  });

  it.each([
    ["no extension takes messages from the site", null],
    ["the extension turns the token down", { signedIn: false }],
  ])("asks to check the extension is on when %s", async (_case, reply) => {
    if (reply !== null) {
      stubExtension(reply);
    }

    const { user } = renderConnect(`?app=extension&extension=${extensionId}&state=${state}`);

    await user.click(screen.getByRole("button", { name: "Continue with Google" }));

    expect(await screen.findByText(/Check PunkTown's extension is on/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continue with Google" })).toBeEnabled();
  });

  it("waits for Google, and lets the visitor try again if it fails", async () => {
    const fake = createFakeAccounts();
    let fail: (error: unknown) => void = () => {};
    vi.mocked(fake.accounts.googleIdToken).mockImplementationOnce(
      () => new Promise<string>((_resolve, reject) => (fail = reject)),
    );
    const { user } = renderConnect(`?port=5123&state=${state}`, fake.accounts);

    await user.click(screen.getByRole("button", { name: "Continue with Google" }));

    expect(screen.getByRole("button", { name: "Continue with Google" })).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent("window that opened");

    fail(new Error("auth/popup-closed-by-user"));

    expect(await screen.findByText("That didn't go through. Try again.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continue with Google" })).toBeEnabled();
  });

  it.each([
    ["no request at all", ""],
    ["a port a program can't listen on", `?port=80&state=${state}`],
    ["a port that isn't a number", `?port=web&state=${state}`],
    ["a code too short to be the terminal's", "?port=5123&state=short"],
    ["an app PunkTown doesn't have", `?port=5123&state=${state}&app=phone`],
    ["an extension with no id", `?app=extension&state=${state}`],
    ["an id Chrome would never give", `?app=extension&extension=not-an-id&state=${state}`],
  ])("offers nothing to press for %s", (_case, search) => {
    renderConnect(search);

    expect(screen.getByText(/didn't come from PunkTown on this computer/)).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("says signing in isn't set up on a build with no Firebase configuration", () => {
    render(<App backend={null} location={{ pathname: "/connect", search: `?port=5123` }} />);

    expect(screen.getByText("Signing in isn't set up on this build yet.")).toBeInTheDocument();
  });
});
