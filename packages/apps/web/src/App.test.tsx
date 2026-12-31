import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useSignedIn } from "./account/AccountContext";
import { createFakeAccounts, pip } from "./account/fakeAccounts.test-utils";
import { App } from "./App";
import type { OpenCrib } from "./crib/cribSnapshot";
import { createFakeCribs } from "./crib/fakeCribs.test-utils";
import { cloversInvite, createFakePeople } from "./people/fakePeople.test-utils";

vi.mock("@react-three/fiber", async () => {
  const React = await import("react");

  return { Canvas: () => React.createElement("canvas", { "data-testid": "r3f-canvas" }) };
});

vi.mock("./IsometricRtsDemo", () => ({
  IsometricRtsDemo: ({ crib }: OpenCrib) => {
    const { account, signOut } = useSignedIn();

    return (
      <main aria-label="Meadow">
        <p>
          {account.displayName}'s meadow, home to {crib.critters.length}
        </p>
        <button onClick={signOut} type="button">
          Sign out
        </button>
      </main>
    );
  },
}));

// Joining remembers the crib joined on this browser, which no other test should inherit.
afterEach(() => window.localStorage.clear());

const renderApp = (pathname = "/", signsInThrough: "popup" | "browser" = "popup") => {
  const fake = createFakeAccounts(signsInThrough);
  const { cribs } = createFakeCribs();
  const { people } = createFakePeople();

  render(
    <App
      backend={{ accounts: fake.accounts, cribs, people }}
      location={{ pathname, search: "" }}
    />,
  );

  return { ...fake, cribs, people, user: userEvent.setup() };
};

describe("App", () => {
  it("shows only the meadow while it checks for a session, then lets a returning visitor in", async () => {
    const { restore } = renderApp();

    expect(screen.getByRole("status")).toHaveTextContent("Opening the meadow");
    expect(screen.getByTestId("r3f-canvas")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Continue with Google" })).not.toBeInTheDocument();

    act(() => restore(pip));

    expect(await screen.findByText("Pip Meadows's meadow, home to 3")).toBeInTheDocument();
  });

  it("asks anyone signed out to sign in before the meadow opens", async () => {
    const { restore, finishSignIn, user, accounts } = renderApp();

    act(() => restore(null));

    expect(screen.getByRole("heading", { name: "PunkTown" })).toBeInTheDocument();
    expect(screen.queryByRole("main", { name: "Meadow" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Continue with Google" }));

    expect(accounts.signIn).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: "Continue with Google" })).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent("Finish signing in with Google");

    await act(async () => finishSignIn(pip));

    expect(await screen.findByText("Pip Meadows's meadow, home to 3")).toBeInTheDocument();
  });

  it("links to what PunkTown keeps about someone before they sign in", async () => {
    const { restore } = renderApp();

    act(() => restore(null));

    expect(await screen.findByRole("link", { name: "Privacy" })).toHaveAttribute(
      "href",
      `${window.location.origin}/privacy`,
    );
  });

  it("sends the desktop app's sign-in to the browser, and can bring a closed tab back", async () => {
    const { restore, finishSignIn, user, accounts } = renderApp("/", "browser");

    act(() => restore(null));
    await user.click(screen.getByRole("button", { name: "Continue with Google" }));

    expect(screen.getByRole("status")).toHaveTextContent(
      "Finish signing in with Google in your browser.",
    );

    await user.click(screen.getByRole("button", { name: "Open your browser again" }));

    expect(accounts.signIn).toHaveBeenCalledTimes(2);

    await act(async () => finishSignIn(pip));

    expect(await screen.findByText("Pip Meadows's meadow, home to 3")).toBeInTheDocument();
  });

  it("says when signing in fails, but not when the visitor closes the popup", async () => {
    const { restore, failSignIn, user } = renderApp();
    const button = () => screen.getByRole("button", { name: "Continue with Google" });

    act(() => restore(null));
    await user.click(button());
    await act(async () => failSignIn("auth/popup-closed-by-user"));

    expect(button()).toBeEnabled();
    expect(screen.getByRole("status")).toHaveTextContent("");

    await user.click(button());
    await act(async () => failSignIn("auth/network-request-failed"));

    expect(screen.getByRole("status")).toHaveTextContent("That didn't go through. Try again.");
  });

  it("returns to the sign-in page after signing out", async () => {
    const { restore, user, accounts } = renderApp();

    act(() => restore(pip));
    await user.click(await screen.findByRole("button", { name: "Sign out" }));

    expect(accounts.signOut).toHaveBeenCalledOnce();
    expect(await screen.findByRole("button", { name: "Continue with Google" })).toBeInTheDocument();
  });

  it("asks someone who opens an invite link to sign in, then whether to join", async () => {
    const { restore, finishSignIn, user, cribs, people } = renderApp(`/join/${cloversInvite.code}`);

    act(() => restore(null));

    expect(screen.getByText(/Someone has asked you into their town/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Continue with Google" }));
    await act(async () => finishSignIn(pip));

    expect(
      await screen.findByRole("heading", { name: "Join Thistle Hollow?" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Clover has asked you into Thistle Hollow/)).toBeInTheDocument();
    expect(cribs.openCrib).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Join Thistle Hollow" }));

    expect(people.join).toHaveBeenCalledWith(cloversInvite, pip);
    expect(await screen.findByText("Pip Meadows's meadow, home to 3")).toBeInTheDocument();
    expect(cribs.openCrib).toHaveBeenCalledWith(pip, "clovers-crib");
    expect(window.location.pathname).toBe("/");
  });

  it("opens their own town when they turn an invite down for now", async () => {
    const { restore, user, cribs, people } = renderApp(`/join/${cloversInvite.code}`);

    act(() => restore(pip));
    await user.click(await screen.findByRole("button", { name: "Not now" }));

    expect(people.join).not.toHaveBeenCalled();
    expect(await screen.findByText("Pip Meadows's meadow, home to 3")).toBeInTheDocument();
    expect(cribs.openCrib).toHaveBeenCalledWith(pip, null);
  });

  it("cannot sign anyone in on a build with no Firebase configuration", () => {
    render(<App backend={null} />);

    expect(screen.getByRole("button", { name: "Continue with Google" })).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Signing in isn't set up on this build yet.",
    );
  });
});
