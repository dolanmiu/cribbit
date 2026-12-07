import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { useSignedIn } from "./account/AccountContext";
import { createFakeAccounts, pip } from "./account/fakeAccounts.test-utils";
import { App } from "./App";

vi.mock("@react-three/fiber", async () => {
  const React = await import("react");

  return { Canvas: () => React.createElement("canvas", { "data-testid": "r3f-canvas" }) };
});

vi.mock("./IsometricRtsDemo", () => ({
  IsometricRtsDemo: function MeadowStandIn() {
    const { account, signOut } = useSignedIn();

    return (
      <main aria-label="Meadow">
        <p>{account.displayName}'s meadow</p>
        <button onClick={signOut} type="button">
          Sign out
        </button>
      </main>
    );
  },
}));

function renderApp() {
  const fake = createFakeAccounts();

  render(<App accounts={fake.accounts} />);

  return { ...fake, user: userEvent.setup() };
}

describe("App", () => {
  it("shows only the meadow while it checks for a session, then lets a returning visitor in", () => {
    const { restore } = renderApp();

    expect(screen.getByRole("status")).toHaveTextContent("Opening the meadow");
    expect(screen.getByTestId("r3f-canvas")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Continue with Google" })).not.toBeInTheDocument();

    act(() => restore(pip));

    expect(screen.getByText("Pip Meadows's meadow")).toBeInTheDocument();
  });

  it("asks anyone signed out to sign in before the meadow opens", async () => {
    const { restore, finishSignIn, user, accounts } = renderApp();

    act(() => restore(null));

    expect(screen.getByRole("heading", { name: "Cribbit" })).toBeInTheDocument();
    expect(screen.queryByRole("main", { name: "Meadow" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Continue with Google" }));

    expect(accounts.signIn).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: "Continue with Google" })).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent("Finish signing in with Google");

    await act(async () => finishSignIn(pip));

    expect(screen.getByText("Pip Meadows's meadow")).toBeInTheDocument();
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
    await user.click(screen.getByRole("button", { name: "Sign out" }));

    expect(accounts.signOut).toHaveBeenCalledOnce();
    expect(await screen.findByRole("button", { name: "Continue with Google" })).toBeInTheDocument();
  });

  it("cannot sign anyone in on a build with no Firebase configuration", () => {
    render(<App accounts={null} />);

    expect(screen.getByRole("button", { name: "Continue with Google" })).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Signing in isn't set up on this build yet.",
    );
  });
});
